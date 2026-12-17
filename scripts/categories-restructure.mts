// `pnpm categories:restructure [--apply] [--quiet]` (owner, 2026-12-07; docs/19-CATEGORIES.md §6).
//
// Brings the categories of the database in the env file to the target set in
// features/categories/category.plan.ts, and moves existing rows to the right category by their description:
//   1. renames the old categories the plan takes over (their rows, budgets and bills follow), and merges
//      a second old one into the same target (its rows move, it is archived);
//   2. adds the groups and the categories that do not exist yet;
//   3. sets each one's group (parent) and note (remarks), and adds its keywords; a keyword the plan gives
//      to another category of the same type leaves the old one;
//   4. moves rows by the rules in `planMoves` (longest keyword wins, a row's own category competes);
//   5. archives what the plan retires;
//   6. checks that every type still has the same number of rows and the same total.
// Without --apply it is a dry run: it reads, prints what it would do, and writes nothing.
// Safe to run again: what is already done is left alone. Run it after every master push that changes
// the plan, on development first:
//   pnpm categories:restructure                       development (.env.local), dry run
//   pnpm categories:restructure --apply
//   node --conditions=react-server --env-file=.env.production --import ./scripts/lib/register-app.mjs scripts/categories-restructure.mts [--apply]
// Needs Supabase first (data_master 'supabase') and the category columns parent, remarks and
// parent_app_id (migration 0017; `pnpm sheets:setup --yes` adds them to the spreadsheet).
// Prints the project's first four letters, names, counts and descriptions; never a secret.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APPLY = process.argv.includes("--apply");
const QUIET = process.argv.includes("--quiet");

// every model, so the queue to the spreadsheets can be written at the end (lib/sheet-sync.ts)
const features = path.resolve("features");
// folders only: features/ also holds files (manifests.ts and its test)
for (const dir of readdirSync(features, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
  for (const file of readdirSync(path.join(features, dir))) {
    if (!file.endsWith(".model.ts")) continue;
    const full = path.join(features, dir, file);
    if (/define(Sharded)?Model\(/.test(readFileSync(full, "utf8"))) await import(pathToFileURL(full).href);
  }
}
const { dataMaster } = await import("../lib/data-store.ts");
const { renameLinked } = await import("../lib/db.ts");
const { drainOutbox } = await import("../lib/sheet-sync.ts");
const { categoryModel, categoryKeywordModel } = await import("../features/categories/category.model.ts");
const { transactionModel } = await import("../features/transactions/transaction.model.ts");
const { budgetModel } = await import("../features/budgets/budget.model.ts");
const { recurringModel } = await import("../features/recurring/recurring.model.ts");
const { planArchive, planCategories, planFixed, planGroups, planMoves } = await import("../features/categories/category.plan.ts");
const { destinationOf } = await import("../features/categories/category.restructure.ts");
const { defaultFlags } = await import("../features/categories/category.rules.ts");

const project = new URL(process.env.SUPABASE_URL ?? "http://none").hostname.slice(0, 4);
console.log(`${APPLY ? "APPLY" : "DRY RUN"} on project ${project}…`);
if ((await dataMaster()) !== "supabase") throw new Error("Supabase is not the master yet (data_master): run the first import first.");

type Cat = { id: string; name: string; type: string; active: boolean; parent: string | null; remarks: string | null };
type Kw = { id: string; keyword: string; category: string };
type Tx = { id: string; category: string; description: string; amount: number; type: string };

const cModel = await categoryModel();
const kModel = await categoryKeywordModel();
const tModel = await transactionModel();

const cats: Cat[] = (await cModel.findMany()).map((c) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  active: c.active,
  parent: c.parent ?? null,
  remarks: c.remarks ?? null,
}));
const keywords: Kw[] = (await kModel.findMany()).map((k) => ({ id: k.id, keyword: k.keyword, category: k.category ?? "" }));
const rows: Tx[] = (await tModel.findMany()).map((t) => ({
  id: t.id,
  category: t.category ?? "",
  description: t.description ?? "",
  amount: Number(t.amount) || 0,
  type: cats.find((c) => c.name === t.category)?.type ?? "?",
}));
const byName = (name: string) => cats.find((c) => c.name === name);
const totals = (list: Tx[]) => {
  const out: Record<string, { rows: number; amount: number }> = {};
  for (const r of list) {
    const t = (out[r.type] ??= { rows: 0, amount: 0 });
    t.rows += 1;
    t.amount = Math.round((t.amount + r.amount) * 100) / 100;
  }
  return out;
};
const before = totals(rows);
// stored names and notes are printed with their control characters replaced (line breaks of the report itself stay), so a
// category name cannot drive the terminal (Cloudflare audit X-32448fed13)
const log = (line: string) => console.log(line.replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === "\n" ? c : "?")));
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/* ------------------------------ the steps, worked out in memory ------------------------------ */

const renames: { from: string; to: string }[] = [];
const merges: { from: string; to: string }[] = [];
for (const target of planCategories) {
  const olds = (target.from ?? []).filter((name) => name !== target.name && byName(name));
  let exists = Boolean(byName(target.name));
  for (const old of olds) {
    const cat = byName(old)!;
    if (cat.type !== target.type) throw new Error(`"${old}" is ${cat.type}, the plan's "${target.name}" is ${target.type}`);
    if (!exists) {
      renames.push({ from: old, to: target.name });
      cat.name = target.name;
      for (const r of rows) if (r.category === old) r.category = target.name;
      for (const k of keywords) if (k.category === old) k.category = target.name;
      for (const c of cats) if (c.parent === old) c.parent = target.name;
      exists = true;
      // an archived one with no rows left was merged before
    } else if (cat.active || rows.some((r) => r.category === old)) merges.push({ from: old, to: target.name });
  }
}

const creates: { name: string; type: string; parent: string | null; remarks: string }[] = [];
for (const g of planGroups) if (!byName(g.name)) creates.push({ name: g.name, type: g.type, parent: null, remarks: g.remarks });
for (const c of planCategories) if (!byName(c.name)) creates.push({ name: c.name, type: c.type, parent: c.parent ?? null, remarks: c.remarks });
for (const c of creates) cats.push({ id: "(new)", name: c.name, type: c.type, active: true, parent: c.parent, remarks: c.remarks });

const updates: { name: string; parent: string | null; remarks: string }[] = [];
const wanted = [
  ...planGroups.map((g) => ({ name: g.name, parent: null as string | null, remarks: g.remarks })),
  ...planCategories.map((c) => ({ name: c.name, parent: c.parent ?? null, remarks: c.remarks })),
  ...planFixed.filter((f) => byName(f.name)).map((f) => ({ name: f.name, parent: null as string | null, remarks: f.remarks })),
];
for (const w of wanted) {
  const cat = byName(w.name)!;
  if (cat.id === "(new)") continue;
  if ((cat.parent ?? null) !== w.parent || (cat.remarks ?? "") !== w.remarks) {
    updates.push(w);
    cat.parent = w.parent;
    cat.remarks = w.remarks;
  }
}

// keywords: the plan's, plus the ones people added that no other category of the type is given
const planKeywords = new Map<string, string[]>([
  ...planCategories.map((c) => [c.name, c.keywords] as const),
  ...planFixed.filter((f) => f.keywords && byName(f.name)).map((f) => [f.name, f.keywords!] as const),
]);
const ownerOf = new Map<string, string>(); // "TYPE:keyword" → category name
for (const [name, list] of planKeywords) for (const k of list) ownerOf.set(`${byName(name)!.type}:${k}`, name);
const keywordDrops: Kw[] = [];
for (const k of keywords) {
  const owner = ownerOf.get(`${byName(k.category)?.type}:${k.keyword}`);
  const merged = merges.some((m) => m.from === k.category);
  if ((owner && owner !== k.category) || merged) keywordDrops.push(k);
}
const kept = keywords.filter((k) => !keywordDrops.includes(k));
const keywordAdds: { keyword: string; category: string }[] = [];
for (const [name, list] of planKeywords)
  for (const keyword of list) if (!kept.some((k) => k.category === name && k.keyword === keyword)) keywordAdds.push({ keyword, category: name });

// rows: merges, then the move rules, each row at most once
const keywordsOf = (name: string) => planKeywords.get(name) ?? kept.filter((k) => k.category === name).map((k) => k.keyword);
const moves = new Map<string, { from: string; to: string; ids: string[]; amount: number; samples: string[] }>();
const moved = new Set<string>();
const note = (r: Tx, to: string) => {
  const key = `${r.category} → ${to}`;
  const m = moves.get(key) ?? { from: r.category, to, ids: [], amount: 0, samples: [] };
  m.ids.push(r.id);
  m.amount += r.amount;
  if (m.samples.length < 6 && r.description && !m.samples.includes(r.description)) m.samples.push(r.description);
  moves.set(key, m);
  moved.add(r.id);
  r.category = to;
};
for (const merge of merges) for (const r of rows) if (r.category === merge.from) note(r, merge.to);
const stayed = new Map<string, Map<string, number>>();
for (const rule of planMoves) {
  if (!byName(rule.from)) continue;
  for (const r of rows) {
    if (r.category !== rule.from || moved.has(r.id)) continue;
    const to = destinationOf(r.description, rule, keywordsOf);
    if (to) note(r, to);
    else {
      const left = stayed.get(rule.from) ?? new Map<string, number>();
      const key = r.description.trim().toLowerCase() || "(no description)";
      left.set(key, (left.get(key) ?? 0) + 1);
      stayed.set(rule.from, left);
    }
  }
}

const archives = [...planArchive, ...merges.map((m) => m.from)].filter((name) => byName(name)?.active);
for (const name of archives) byName(name)!.active = false;
// a row takes the type of the category it ends in: a move across types would show here
const after = totals(rows.map((r) => ({ ...r, type: byName(r.category)?.type ?? "?" })));

/* ------------------------------ the report ------------------------------ */

log(`\nRename (${renames.length}):`);
for (const r of renames) log(`  ${r.from} → ${r.to}`);
log(`Merge into another, then archive (${merges.length}):`);
for (const m of merges) log(`  ${m.from} → ${m.to}`);
log(`Add (${creates.length}):`);
for (const c of creates) log(`  ${c.name} (${c.type}${c.parent ? `, in ${c.parent}` : ""})`);
log(`Set group or note (${updates.length}): ${updates.map((u) => u.name).join(", ") || "none"}`);
log(`Keywords: add ${keywordAdds.length}, remove ${keywordDrops.length}${keywordDrops.length ? ` (${keywordDrops.map((k) => `${k.keyword} from ${k.category}`).join(", ")})` : ""}`);
log(`Archive (${archives.length}): ${archives.join(", ") || "none"}`);
log(`\nMove rows (${moved.size}):`);
for (const m of [...moves.values()].sort((a, b) => b.ids.length - a.ids.length)) {
  log(`  ${m.from} → ${m.to}: ${m.ids.length} rows, ${fmt(m.amount)}`);
  if (!QUIET) log(`      e.g. ${m.samples.join(" | ")}`);
}
if (!QUIET) {
  log(`\nStayed, most frequent descriptions per source (read these for misses):`);
  for (const [from, left] of stayed) {
    const top = [...left].sort((a, b) => b[1] - a[1]).slice(0, 12);
    log(`  ${from} (${[...left.values()].reduce((a, b) => a + b, 0)} rows): ${top.map(([d, n]) => (n > 1 ? `${d} ×${n}` : d)).join(" | ")}`);
  }
}
const same = JSON.stringify(before) === JSON.stringify(after);
log(`\nRows and totals per type ${same ? "unchanged" : "CHANGED"}: ${Object.entries(after).map(([t, v]) => `${t} ${v.rows} rows ${fmt(v.amount)}`).join("; ")}`);
if (!same) throw new Error("A move would change a type's rows or total: nothing written.");

if (!APPLY) {
  log("\nDry run: nothing written. Add --apply to write.");
  process.exit(0);
}

/* ------------------------------ writing ------------------------------ */

const idOf = async (name: string) => (await cModel.findMany({ where: { name } }))[0]?.id;

for (const r of renames) {
  const id = (await idOf(r.from))!;
  await cModel.updateById(id, { name: r.to });
  try {
    await renameLinked("category", r.from, r.to);
  } catch (error) {
    await cModel.updateById(id, { name: r.from });
    throw error;
  }
  log(`renamed ${r.from} → ${r.to}`);
}
// groups first, so a child can name its parent
for (const c of creates) {
  const flags = defaultFlags(c.type as never);
  await cModel.create({ name: c.name, type: c.type as never, in_reports: flags.inReports, in_wealth: flags.inWealth, parent: c.parent, remarks: c.remarks, active: true });
}
log(`added ${creates.length}`);
for (const u of updates) await cModel.updateById((await idOf(u.name))!, { parent: u.parent, remarks: u.remarks });
log(`set group or note on ${updates.length}`);

if (keywordDrops.length) await kModel.delete({ id: { in: keywordDrops.map((k) => k.id) } });
for (let i = 0; i < keywordAdds.length; i += 200) await kModel.createMany(keywordAdds.slice(i, i + 200));
log(`keywords: +${keywordAdds.length} -${keywordDrops.length}`);

// a merged category's budgets and bills follow its rows
const bModel = await budgetModel();
const rModel = await recurringModel();
for (const m of merges) {
  await bModel.update({ category: m.from }, { category: m.to });
  await rModel.update({ category: m.from }, { category: m.to });
}
for (const m of moves.values()) {
  for (let i = 0; i < m.ids.length; i += 200) await tModel.update({ id: { in: m.ids.slice(i, i + 200) } }, { category: m.to });
  log(`moved ${m.ids.length} ${m.from} → ${m.to}`);
}
for (const name of archives) await cModel.updateById((await idOf(name))!, { active: false });
log(`archived ${archives.length}`);

// the check, read again from the database
const names = new Map((await cModel.findMany()).map((c) => [c.name, c.type]));
const check = totals((await tModel.findMany()).map((t) => ({ id: t.id, category: t.category ?? "", description: "", amount: Number(t.amount) || 0, type: names.get(t.category ?? "") ?? "?" })));
const ok = JSON.stringify(check) === JSON.stringify(before);
log(`\nCheck after writing: rows and totals per type ${ok ? "unchanged" : "CHANGED, look at it now"}.`);

log("Copying the changes to the spreadsheets…");
const result = await drainOutbox();
log(`spreadsheets: ${result.written.length} tabs written${result.failed.length ? `, ${result.failed.length} failed (the next save or the midnight job tries again)` : ""}`);
process.exit(ok ? 0 : 1);
