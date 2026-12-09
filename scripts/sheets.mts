// F15: `pnpm sheets:check` compares the spreadsheets in Settings → Spreadsheets with the model
// schemas and writes nothing. `pnpm sheets:setup` shows the same report and, with `--yes`, creates the
// missing Tables, adds the missing columns and the name dropdowns (gsheet-orm `create`, `migrate` and
// `dropdownFrom`) and puts the columns in the models' order, id last (`arrange()`), then checks again.
// Only the spreadsheets of the current setting are touched; there is no way to pass another id.
//
// Dropdowns for enum columns come with the Tables gsheet-orm creates. Number and date formats and the
// guarded formula row are not set here (docs/09-SETUP.md §2).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { StructureCheck } from "@mnugrohoe/gsheet-orm";

const mode = process.argv[2];
const write = mode === "setup" && process.argv.includes("--yes");
if (mode !== "check" && mode !== "setup") {
  console.error("usage: sheets.mts check | setup [--yes]");
  process.exit(2);
}

// every feature file that defines a model registers it in lib/db.ts on import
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
const { getSheetsSetting } = await import("../lib/sheets-config.ts");

const setting = await getSheetsSetting();
if (!setting.spreadsheetId && setting.shards.length === 0) {
  console.error("No spreadsheet is set. Set them in Settings → Spreadsheets first.");
  process.exit(1);
}
const client = sheetsClient(setting);

type Report = StructureCheck & { shard?: string };

async function checkAll(): Promise<Report[]> {
  const out: Report[] = [];
  for (const spec of modelRegistry) {
    const result = await buildFromSpec(client, spec, false).check();
    out.push(...(Array.isArray(result) ? result : [result]));
  }
  return out;
}

function print(reports: Report[]) {
  for (const r of reports) {
    const where = r.shard ? `${r.model} [${r.shard}]` : r.model;
    if (r.source === null) {
      console.log(`✗ ${where}: no Table yet (${r.missing.length} columns to create)`);
      continue;
    }
    const parts = [
      r.missing.length ? `missing ${r.missing.join(", ")}` : "",
      r.missingComputed.length ? `formula columns missing ${r.missingComputed.join(", ")}` : "",
      r.extra.length ? `extra (kept) ${r.extra.join(", ")}` : "",
      r.ordered ? "" : "columns out of order",
    ].filter(Boolean);
    console.log(`${r.ok && r.ordered ? "✓" : "✗"} ${where} (${r.source})${parts.length ? ": " + parts.join("; ") : ""}`);
  }
}

const before = await checkAll();
print(before);
const broken = before.filter((r) => !r.ok || !r.ordered);

if (mode === "check" || broken.length === 0) {
  console.log(broken.length ? `\n${broken.length} to fix. Run \`pnpm sheets:setup\` to see what it would add.` : "\nAll models match.");
  process.exit(broken.length ? 1 : 0);
}
if (!write) {
  console.log(`\n${broken.length} to fix. \`pnpm sheets:setup --yes\` creates the missing Tables and columns.`);
  process.exit(1);
}

// the older year spreadsheets read the lists from a copy: it comes first, so their dropdowns can point at it
const { copyListsToYearFiles } = await import("../lib/sheet-lists.ts");
const lists = await copyListsToYearFiles();
for (const c of lists.copied) console.log(`lists: ${c.table} copied into ${c.spreadsheetId} (${c.rows} rows)`);
for (const f of lists.failed) console.log(`✗ lists: ${f.table} into ${f.spreadsheetId}: ${f.reason}`);

const names = new Set(broken.map((r) => r.model));
for (const spec of modelRegistry.filter((s) => names.has(s.name))) {
  console.log(`setting up ${spec.name}…`);
  const model = buildFromSpec(client, spec, true);
  await model.sync();
  await model.arrange();
}
console.log("\nAfter setup:");
const after = await checkAll();
print(after);
process.exit(after.every((r) => r.ok && r.ordered) ? 0 : 1);
