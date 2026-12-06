// Q101 (owner, 2026-12-06): brings the two report tabs of the old spreadsheet back, "Account Summary" and
// "Dashboard Monthly", with the hidden "chart_data" tab that feeds the dashboard's pivot tables.
//   pnpm sheets:reports <old spreadsheet id>         shows what it would copy, writes nothing
//   pnpm sheets:reports <old spreadsheet id> --yes   copies them into the main spreadsheet of Settings →
//                                                    Spreadsheets, replacing tabs of the same title
// The old formulas read the old Tables (Account, Debt, Category, Transaction) with their old column names
// and values. They are rewritten for the new Tables below; pivot tables are pointed at `transaction`
// with the columns found by name, and the pie of account balances at the account Table. Run it again after the old tabs change: it copies them fresh.
import type { SheetsApi } from "@mnugrohoe/gsheet-orm";

const from = process.argv[2];
const write = process.argv.includes("--yes");
if (!from || from.startsWith("-")) {
  console.error("usage: sheets:reports <old spreadsheet id> [--yes]");
  process.exit(2);
}

const { sheetsClient } = await import("../lib/db.ts");
const { getSheetsSetting, defaultSpreadsheetId } = await import("../lib/sheets-config.ts");
const setting = await getSheetsSetting();
const client = sheetsClient(setting);
const to = defaultSpreadsheetId(setting);
if (!to) throw new Error("No main spreadsheet in Settings → Spreadsheets.");
if (to === from) throw new Error("The old spreadsheet is the main spreadsheet: nothing to copy.");

const sheets = ["Account Summary", "Dashboard Monthly", "chart_data"];

// old type values → the new enums (docs/04-DATABASE.md)
const types: Record<string, string> = {
  Income: "INCOME",
  Expense: "EXPENSE",
  "Transfer In": "TRANSFER_IN",
  "Transfer Out": "TRANSFER_OUT",
  "Office Income": "OFFICE_INCOME",
  "Office Expense": "OFFICE_EXPENSE",
};
const accountTypes: Record<string, string> = { Debit: "BANK", Tabungan: "SAVINGS", Cash: "CASH", Kredit: "CREDIT_CARD" };

const replace: [string | RegExp, string][] = [
  // Account
  [/XLOOKUP\(([^;()]+);Account\[Name\];Account\[Logo\]\)/g, 'IFERROR(IMAGE(XLOOKUP($1;account[name];account[logo]));"")'],
  ["Account[Sisa Limit / Kekurangan Target]", "account[remaining]"],
  ["Account[Limit / Target]", "ARRAYFORMULA(IFERROR(account[credit_limit]*1;0)+IFERROR(account[target]*1;0))"],
  ["Account[Amount IDR]", "account[balance_idr]"],
  ["Account[Amount]", "account[balance]"],
  ["Account[Curr]", "account[curr]"],
  ["Account[Name]", "account[name]"],
  ["Account[Transfer Type]", "account[type]"],
  ["Account[Remarks]", "account[remarks]"],
  ['"Rp"', '"IDR"'],
  // Debt: the name is the key now (unique, Q101)
  ["Debt[ID]", "debt[name]"],
  ["Debt[Active]", "debt[active]"],
  ["Debt[Amount]", "debt[amount]"],
  ["Debt[Payment]", "debt[payment]"],
  ["Debt[Type]", "debt[type]"],
  ["Debt[Name]", "debt[name]"],
  // Category, Transaction
  ["Category[Name]", "category[name]"],
  ["Category[Type]", "category[type]"],
  ["Transaction[Date]", "transaction[date]"],
  ["Transaction[AmountIdr]", "transaction[amount_idr]"],
  // the yearly dashboard is not copied: its year is this year
  ["'Dashboard Yearly'!F2", "YEAR(TODAY())"],
  // pivot value names in GETPIVOTDATA. The old names no longer matched their pivot tables, so these cells
  // showed 0; they now name the value each pivot sums: amount_idr (C2, C12) and amount (AG2)
  [/"SUM of (Calc)?Amount"/g, '"SUM of amount_idr"'],
  [/GETPIVOTDATA\("Amount"/g, 'GETPIVOTDATA("SUM of amount"'],
  ['"Transfer Type"', '"type"'],
  ['"Account"', '"account"'],
  ['"Date - Month"', '"date - Month"'],
  // values
  ...Object.entries(types).map(([o, n]) => [`"${o}"`, `"${n}"`] as [string, string]),
  ...Object.entries(accountTypes).map(([o, n]) => [`"${o}"`, `"${n}"`] as [string, string]),
];

// old Transaction columns by offset → new column names
const oldColumns = [
  "readable_id", // TransId
  "date",
  "person",
  "category",
  "type", // TransferType
  "description",
  "curr",
  "amount", // Amount: unsigned, in the account's currency, like the new `amount`
  "amount_idr", // AmountIdr: signed, in IDR
  "account",
  "recurring", // RecurringID
  "debt", // DebtID
  "analytics_account",
  "group_id",
];

const api: SheetsApi = client.apiFor(to);
const tables = (await api.listSheets()).flatMap((s) => s.tables.map((t) => ({ ...t, rowCount: s.rowCount ?? t.range.endRowIndex })));
async function table(name: string) {
  const meta = tables.find((t) => t.name === name);
  if (!meta) throw new Error(`The main spreadsheet has no ${name} Table.`);
  const row = meta.range.startRowIndex + 1;
  const header = ((await api.getValues(`'${meta.sheetTitle}'!${row}:${row}`))[0] ?? [])
    .slice(meta.range.startColumnIndex, meta.range.endColumnIndex)
    .map(String);
  return { ...meta, header };
}
const txMeta = await table("transaction");
const header = txMeta.header;
const accountMeta = await table("account");

// the old Account Table (tab config_account) by column → new account columns; the account summary's pie reads it
const oldAccountColumns: Record<number, string> = { 0: "name", 1: "curr", 2: "balance", 3: "balance_idr", 4: "type", 7: "remarks", 8: "logo" };
const offsetOf = (old: number) => {
  const name = oldColumns[old];
  const at = header.indexOf(name ?? "");
  if (at < 0) throw new Error(`pivot reads old column ${old} (${name}), which the transaction Table does not have`);
  return at;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pivot definitions are Google's JSON
function pivot(p: any, at: { sheet: string; row: number; column: number }) {
  const sheetId = p.source?.sheetId;
  p.source = {
    ...(sheetId ? { sheetId } : {}),
    startRowIndex: txMeta.range.startRowIndex,
    // to the end of the tab, so rows added later are counted; every pivot here filters on the date
    endRowIndex: txMeta.rowCount,
    startColumnIndex: txMeta.range.startColumnIndex,
    endColumnIndex: txMeta.range.endColumnIndex,
  };
  for (const key of ["rows", "columns", "values"] as const) {
    for (const g of p[key] ?? []) if (typeof g.sourceColumnOffset === "number") g.sourceColumnOffset = offsetOf(g.sourceColumnOffset);
  }
  // `criteria` is the old form of `filterSpecs`; Google keeps both, filterSpecs wins
  delete p.criteria;
  for (const f of p.filterSpecs ?? []) {
    const old = f.columnOffsetIndex;
    f.columnOffsetIndex = offsetOf(old);
    const c = f.filterCriteria ?? {};
    if (c.condition) delete c.visibleValues; // cached dates of the old sheet; the condition decides
    else if (c.visibleValues && oldColumns[old] === "type") c.visibleValues = c.visibleValues.map((v: string) => types[v] ?? v);
  }
  console.log(`  pivot at ${at.sheet} R${at.row + 1}C${at.column + 1}: rows ${(p.rows ?? []).map((g: { sourceColumnOffset: number }) => header[g.sourceColumnOffset]).join(", ") || "-"}`);
  return p;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- chart definitions are Google's JSON */
function chart(c: any, at: { sheet: string; title: (sheetId: number) => string | undefined }) {
  const walk = (v: any): void => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (typeof v.startColumnIndex === "number" && at.title(v.sheetId ?? 0) === accountMeta.sheetTitle) {
      const name = oldAccountColumns[v.startColumnIndex];
      const i = accountMeta.header.indexOf(name ?? "");
      if (i < 0) throw new Error(`a chart on ${at.sheet} reads old Account column ${v.startColumnIndex}, which has no counterpart`);
      v.startColumnIndex = accountMeta.range.startColumnIndex + i;
      v.endColumnIndex = v.startColumnIndex + 1;
      v.startRowIndex = accountMeta.range.startRowIndex;
      v.endRowIndex = accountMeta.rowCount; // every account, also ones added later
      return;
    }
    Object.values(v).forEach(walk);
  };
  walk(c.spec);
  return c;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const oldTitles = (await client.apiFor(from).listSheets()).map((s) => s.title);
const missing = sheets.filter((s) => !oldTitles.includes(s));
if (missing.length) throw new Error(`The old spreadsheet has no tab ${missing.join(", ")}.`);
const here = (await api.listSheets()).map((s) => s.title);
console.log(`copy ${sheets.join(", ")} from ${from} into ${to}`);
const replaced = sheets.filter((s) => here.includes(s));
if (replaced.length) console.log(`replaces the tabs ${replaced.join(", ")} already there`);
if (!write) {
  console.log("Nothing written. Add --yes to copy.");
  process.exit(0);
}

const result = await client.copySheets({ from, to, sheets, replace, sheetMap: { Transaction: txMeta.sheetTitle, config_account: accountMeta.sheetTitle }, pivot, chart, overwrite: true });
console.log(`copied ${result.sheets.map((s) => s.title).join(", ")}; ${result.formulas} formulas written`);
for (const s of result.skippedCharts) console.log(`  chart left as copied on ${s.sheet}: ${s.reason}`);
