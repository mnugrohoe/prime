// Q101 (owner, 2026-12-06): links become names people pick from a dropdown, with the `*_app_id` columns
// as formulas that look the ids up, and the columns in the models' order (the id last).
// `pnpm sheets:names` reports what it would change and writes nothing. `pnpm sheets:names --yes`, per
// spreadsheet of Settings → Spreadsheets:
//   1. stops when a name used as a key (category, account, analytics_account, recurring, debt) of the
//      main spreadsheet is duplicated, because a lookup by name would pick the wrong row; then copies the
//      lists into the older year spreadsheets (lib/sheet-lists.ts), which look names up there;
//   2. renames the `<target>_name` helper columns to `<target>` (transaction, debt);
//   3. lets gsheet-orm add the missing name columns and their dropdowns (sync, migrate on);
//   4. fills each name column from the id the row holds now;
//   5. writes every formula column again from lib/sheet-formulas.ts, on every row;
//   6. arranges the columns (model.arrange()).
// Safe to run again: a table that is already converted only gets its formulas written again.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { FieldDef, Schema, SheetMeta, SheetsApi, TableMeta } from "@mnugrohoe/gsheet-orm";

const write = process.argv.includes("--yes");

const features = path.resolve("features");
// folders only: features/ also holds files (manifests.ts and its test)
for (const dir of readdirSync(features, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
  for (const file of readdirSync(path.join(features, dir))) {
    if (!file.endsWith(".model.ts")) continue;
    const full = path.join(features, dir, file);
    if (/define(Sharded)?Model\(/.test(readFileSync(full, "utf8"))) await import(pathToFileURL(full).href);
  }
}
const { modelRegistry, buildFromSpec, sheetsClient } = await import("../lib/db.ts");
const { getSheetsSetting, defaultSpreadsheetId } = await import("../lib/sheets-config.ts");
const { copyListsToYearFiles } = await import("../lib/sheet-lists.ts");

/** Name column, id column, target table, and the old helper column that becomes the name column. */
type Link = { name: string; id: string; target: string; helper?: string };
const plan: Record<string, Link[]> = {
  transaction: [
    { name: "category", id: "category_app_id", target: "category", helper: "category_name" },
    { name: "account", id: "account_app_id", target: "account", helper: "account_name" },
    { name: "recurring", id: "recurring_app_id", target: "recurring" },
    { name: "debt", id: "debt_app_id", target: "debt" },
    { name: "analytics_account", id: "analytics_account_app_id", target: "analytics_account" },
  ],
  category_keyword: [{ name: "category", id: "category_app_id", target: "category" }],
  budget: [{ name: "category", id: "category_app_id", target: "category" }],
  recurring: [
    { name: "category", id: "category_app_id", target: "category" },
    { name: "account", id: "account_app_id", target: "account" },
    { name: "debt", id: "debt_app_id", target: "debt" },
  ],
  debt: [{ name: "account", id: "account_app_id", target: "account", helper: "account_name" }],
};
const keyTables = ["category", "account", "analytics_account", "recurring", "debt"];

const setting = await getSheetsSetting();
const client = sheetsClient(setting);
const ids = [...new Set([defaultSpreadsheetId(setting), ...setting.shards.map((s) => s.spreadsheetId)].filter(Boolean))] as string[];

const colLetter = (n: number) => {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const quote = (t: string) => `'${t.replace(/'/g, "''")}'`;

interface Loaded {
  meta: TableMeta;
  header: string[];
  rows: unknown[][];
  firstRow: number;
}

async function load(api: SheetsApi, sheets: SheetMeta[], table: string): Promise<Loaded | null> {
  const meta = sheets.flatMap((s) => s.tables).find((t) => t.name === table);
  if (!meta) return null;
  const r = meta.range;
  const q = quote(meta.sheetTitle);
  const firstRow = r.startRowIndex + 1;
  const values = await api.getValues(`${q}!${colLetter(r.startColumnIndex + 1)}${firstRow}:${colLetter(r.endColumnIndex)}${r.endRowIndex}`);
  const header = (values[0] ?? []).map((c) => String(c ?? ""));
  return { meta, header, rows: values.slice(1), firstRow };
}

/** A formula template of lib/sheet-formulas.ts for one row: `{column}` becomes that column's cell. */
function render(template: string, header: string[], startColumn: number, row: number): string {
  return template.replace(/\{([A-Za-z_][\w ]*)\}/g, (whole, name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`formula refers to {${name}}, which is not a column`);
    return `${colLetter(startColumn + i + 1)}${row}`;
  });
}

// 1. names used as keys must be unique. The lists live in the main spreadsheet; an older year spreadsheet
//    gets a copy (lib/sheet-lists.ts), so every spreadsheet looks names up in the main one's lists.
let problems = 0;
const main = defaultSpreadsheetId(setting);
if (!main) throw new Error("No main spreadsheet in Settings → Spreadsheets.");
const names = new Map<string, Map<string, string>>();
{
  const api = client.apiFor(main);
  const sheets = await api.listSheets();
  for (const table of keyTables) {
    const t = await load(api, sheets, table);
    if (!t) continue;
    const idAt = t.header.indexOf("app_id");
    const nameAt = t.header.indexOf("name");
    const byId = new Map<string, string>();
    const seen = new Map<string, number>();
    for (const row of t.rows) {
      const appId = String(row[idAt] ?? "");
      const name = String(row[nameAt] ?? "").trim();
      if (!appId || !name) continue;
      byId.set(appId, name);
      seen.set(name.toLowerCase(), (seen.get(name.toLowerCase()) ?? 0) + 1);
    }
    const twice = [...seen].filter(([, n]) => n > 1).map(([n]) => n);
    if (twice.length) {
      problems++;
      console.log(`✗ ${table}: the same name more than once: ${twice.join(", ")}. Rename them first.`);
    }
    names.set(table, byId);
  }
}

// the older spreadsheets need the lists before their dropdowns and id formulas can work
if (write && !problems) {
  const copy = await copyListsToYearFiles();
  for (const c of copy.copied) console.log(`lists: ${c.table} copied into ${c.spreadsheetId} (${c.rows} rows)`);
  for (const f of copy.failed) {
    problems++;
    console.log(`✗ lists: ${f.table} into ${f.spreadsheetId}: ${f.reason}`);
  }
}

for (const id of problems ? [] : ids) {
  const api = client.apiFor(id);
  const sheets = await api.listSheets();
  console.log(`\n== spreadsheet ${id}`);

  for (const [table, links] of Object.entries(plan)) {
    const spec = modelRegistry.find((s) => s.name === table);
    let t = await load(api, sheets, table);
    if (!spec || !t) continue;
    const renames = links.filter((l) => l.helper && t!.header.includes(l.helper) && !t!.header.includes(l.name));
    const adds = links.filter((l) => !t!.header.includes(l.name) && !renames.includes(l));
    const unknown = links.flatMap((l) => {
      const at = t!.header.indexOf(l.id);
      if (at < 0) return [];
      const known = names.get(l.target) ?? new Map();
      return t!.rows.map((r) => String(r[at] ?? "")).filter((v) => v && !known.has(v)).map((v) => `${l.id} ${v}`);
    });
    console.log(
      `${table}: ${t.rows.length} rows` +
        (renames.length ? `; rename ${renames.map((l) => `${l.helper} → ${l.name}`).join(", ")}` : "") +
        (adds.length ? `; add ${adds.map((l) => l.name).join(", ")}` : "") +
        (unknown.length ? `; ${unknown.length} links to a row that is gone (left blank): ${[...new Set(unknown)].slice(0, 5).join(", ")}` : ""),
    );
    if (!write) continue;

    // 2. helper columns become the name columns
    const q = quote(t.meta.sheetTitle);
    const start = t.meta.range.startColumnIndex;
    if (renames.length) {
      await api.batchUpdateValues(
        renames.map((l) => ({ range: `${q}!${colLetter(start + t!.header.indexOf(l.helper!) + 1)}${t!.firstRow}`, values: [[l.name]] })),
      );
    }
    // 3. missing name columns and the dropdowns (gsheet-orm, migrate on); a sharded model syncs every spreadsheet
    await buildFromSpec(client, spec, true).sync();
    t = (await load(api, await api.listSheets(), table))!;

    // 4. names from the ids the rows hold now (before the id columns turn into formulas)
    const data: { range: string; values: unknown[][] }[] = [];
    const last = t.firstRow + t.rows.length;
    for (const l of links) {
      const idAt = t.header.indexOf(l.id);
      const nameAt = t.header.indexOf(l.name);
      if (idAt < 0 || nameAt < 0) continue;
      const known = names.get(l.target) ?? new Map<string, string>();
      const already = t.rows.some((r) => String(r[nameAt] ?? "") !== "" && !String(r[nameAt]).startsWith("="));
      if (already && !renames.includes(l)) continue; // converted before: the names are the source now
      const col = colLetter(start + nameAt + 1);
      data.push({ range: `${q}!${col}${t.firstRow + 1}:${col}${last}`, values: t.rows.map((r) => [known.get(String(r[idAt] ?? "")) ?? ""]) });
    }
    if (data.length) await api.batchUpdateValues(data);

    // 5. every formula column, on every row
    const formulas: { range: string; values: unknown[][] }[] = [];
    for (const [key, def] of Object.entries(spec.schema as Schema)) {
      const f = typeof def === "string" ? undefined : (def as FieldDef).formula;
      const at = t.header.indexOf(key);
      if (!f || at < 0) continue;
      const col = colLetter(start + at + 1);
      formulas.push({
        range: `${q}!${col}${t.firstRow + 1}:${col}${last}`,
        values: t.rows.map((_, i) => [render(f, t!.header, start, t!.firstRow + 1 + i)]),
      });
    }
    if (formulas.length) await api.batchUpdateValues(formulas, "USER_ENTERED");

    // 6. the columns in the model's order
    const model = buildFromSpec(client, spec, true);
    await model.arrange();
    console.log(`  ✓ ${table}: names filled, ${formulas.length} formula columns written, columns arranged`);
  }
}
if (problems) {
  console.log(`\n${problems} to fix first. The spreadsheets were not converted.`);
  process.exit(1);
}
console.log(write ? "\nDone. Run `pnpm sheets:check` to compare with the models." : "\nNothing written. `pnpm sheets:names --yes` makes these changes.");
