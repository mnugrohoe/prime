// `pnpm categories:icons [--apply]` (owner, 2026-12-10): gives every category without an icon the default
// for its name (features/categories/category.icons.ts), so existing categories show their own icon and it
// can be changed in the category form. A category that already has one is left alone; safe to run again.
// Without --apply it is a dry run. Needs migration 0004 and `pnpm sheets:setup --yes` (the icon column).
// Development reads .env.local; production only with the owner's go-ahead:
//   node --conditions=react-server --env-file=.env.production --import ./scripts/lib/register-app.mjs scripts/category-icons.mts [--apply]
// Prints the project's first four letters and category names; never a secret.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APPLY = process.argv.includes("--apply");

// every model, so the queue to the spreadsheets can be written at the end (lib/sheet-sync.ts)
const features = path.resolve("features");
for (const dir of readdirSync(features, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
  for (const file of readdirSync(path.join(features, dir))) {
    if (!file.endsWith(".model.ts")) continue;
    const full = path.join(features, dir, file);
    if (/define(Sharded)?Model\(/.test(readFileSync(full, "utf8"))) await import(pathToFileURL(full).href);
  }
}
const { drainOutbox } = await import("../lib/sheet-sync.ts");
const { categoryModel } = await import("../features/categories/category.model.ts");
const { defaultCategoryIcon, isCategoryIcon } = await import("../features/categories/category.icons.ts");

const project = new URL(process.env.SUPABASE_URL ?? "http://none").hostname.slice(0, 4);
console.log(`${APPLY ? "APPLY" : "DRY RUN"} on project ${project}…`);

const model = await categoryModel();
const rows = await model.findMany({ orderBy: { field: "name", dir: "asc" } });
const todo = rows.filter((r) => !isCategoryIcon(r.icon));
for (const r of todo) console.log(`  ${r.name} → ${defaultCategoryIcon(r.name, r.type as never)}`);
console.log(`${todo.length} of ${rows.length} categories without an icon.`);
if (!APPLY || todo.length === 0) process.exit(0);

for (const r of todo) await model.updateById(r.id, { icon: defaultCategoryIcon(r.name, r.type as never) });
const result = await drainOutbox();
console.log(`set ${todo.length}; spreadsheets: ${result.written.length} tabs written${result.failed.length ? `, ${result.failed.length} failed (the midnight job tries again)` : ""}`);
process.exit(0);
