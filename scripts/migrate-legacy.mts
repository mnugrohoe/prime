// `pnpm migrate-legacy [--apply] [--delete-legacy] [--source <spreadsheetId>]` (F13, docs/04-DATABASE.md §7).
//
// Moves the legacy layout (Transaction, Category, Account, ExchangeRate, Recurring, Debt, Analytics
// Account, Budgeting) into the Prime Tables of the spreadsheets set in Settings (app_settings.sheets).
//   (no flag)        dry run: reads, maps, checks, prints counts. Writes nothing.
//   --apply          writes, then compares every account balance with the legacy sheet.
//   --delete-legacy  after a passing check, deletes the legacy tabs. Only when they sit in the target
//                    spreadsheet (the development copy); a separate legacy file is never touched.
// Refuses to write into Tables that already hold rows, so it cannot run twice.
// Prints names and counts only, never secrets.

import { createClient } from "@supabase/supabase-js";
import { GSheetDB, type SheetMeta } from "@mnugrohoe/gsheet-orm";
import { v7 } from "uuid";
import { sheetFormulas } from "../lib/sheet-formulas.ts";
import { persons, signOf, type TransactionType } from "../lib/domain.ts";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply") || args.includes("--delete-legacy");
const DELETE = args.includes("--delete-legacy");
const sourceArg = args.includes("--source") ? args[args.indexOf("--source") + 1] : undefined;

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};

// ---------------------------------------------------------------- settings and clients

const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: setting, error } = await supabase.from("app_settings").select("value").eq("key", "sheets").single();
if (error) throw error;
const sheets = setting.value as {
  spreadsheetId: string | null;
  shards: { spreadsheetId: string; years: [number, number | null]; label?: string }[];
};
const target = sheets.spreadsheetId ?? sheets.shards.find((s) => s.years[1] === null)?.spreadsheetId;
if (!target) throw new Error("No spreadsheet in Settings → Spreadsheets.");
const source = sourceArg ?? target;

const db = new GSheetDB({
  spreadsheetId: target,
  shards: sheets.shards.length ? sheets.shards : undefined,
  credentials: { clientEmail: env("GOOGLE_SERVICE_ACCOUNT_EMAIL"), privateKey: env("GOOGLE_PRIVATE_KEY") },
});
const legacy = db.apiFor(source);

// ---------------------------------------------------------------- read the legacy tabs

const sheetList: SheetMeta[] = await legacy.listSheets();

/** First tab that exists among the names the legacy file used (renamed `legacy_*` / `config_*` in the dev copy). */
async function readTab(names: string[]): Promise<{ tab: SheetMeta; rows: unknown[][] }> {
  const tab = sheetList.find((s) => names.includes(s.title));
  if (!tab) throw new Error(`Legacy tab not found: ${names.join(" or ")}`);
  return { tab, rows: (await legacy.getValues(`'${tab.title}'!A1:Z`)) ?? [] };
}

/** Rows below the header row that contains every name in `must`, as objects keyed by header. */
function records(rows: unknown[][], must: string[]): Record<string, unknown>[] {
  const at = rows.findIndex((r) => must.every((m) => r.map(String).includes(m)));
  if (at < 0) throw new Error(`Header with ${must.join(", ")} not found`);
  const header = rows[at].map((h) => String(h ?? "").trim());
  return rows
    .slice(at + 1)
    .filter((r) => r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const text = (v: unknown) => String(v ?? "").trim();
const orNull = (v: unknown) => (text(v) === "" || text(v).startsWith("#") ? null : text(v));
const bool = (v: unknown) => v === true || text(v).toUpperCase() === "TRUE";
const cents = (v: unknown) => Math.round(Number(v) * 100) / 100;
/** Sheets date serial (days since 30/12/1899) to a calendar date at 00:00 UTC. */
const serialDate = (v: unknown) => (text(v) === "" ? null : new Date(Date.UTC(1899, 11, 30) + Number(v) * 86_400_000));

const legacyTabs = {
  category: await readTab(["config_category", "Category"]),
  account: await readTab(["config_account", "Account"]),
  currency: await readTab(["currency", "ExchangeRate"]),
  analytics: await readTab(["legacy_analytics_account", "Analytics Account"]),
  debt: await readTab(["hutang_piutang", "Debt"]),
  recurring: await readTab(["recurring_trans", "Recurring"]),
  budget: await readTab(["Budgeting"]),
  transaction: await readTab(["legacy_Transaction", "Transaction"]),
  person: await readTab(["config_person", "Person"]),
};

const problems: string[] = [];

// ---------------------------------------------------------------- categories

const typeOf: Record<string, TransactionType> = {
  Expense: "EXPENSE",
  Income: "INCOME",
  "Transfer In": "TRANSFER_IN",
  "Transfer Out": "TRANSFER_OUT",
  "Office Expense": "OFFICE_EXPENSE",
  "Office Income": "OFFICE_INCOME",
};

/** Legacy names that become the fixed categories of docs/04-DATABASE.md §3 (same sign as before). */
const renamed: Record<string, { name: string; type: TransactionType }> = {
  "Opening Ballance Plus": { name: "Opening Balance", type: "INCOME" },
  "Opening Ballance Min": { name: "Opening Balance Out", type: "EXPENSE" },
  "Income Adjustment": { name: "Adjustment In", type: "INCOME" },
  "Expense Adjustment": { name: "Adjustment Out", type: "EXPENSE" },
  "Transportation / Travel": { name: "Transportation/Travel", type: "EXPENSE" },
};
const openingNames = new Set(["Opening Balance", "Opening Balance Out"]);

const categoryRows = records(legacyTabs.category.rows, ["Name", "Type"]).map((r) => {
  const legacyName = text(r.Name);
  const fixed = renamed[legacyName];
  const type = fixed?.type ?? typeOf[text(r.Type)];
  if (!type) problems.push(`category "${legacyName}": unknown type "${text(r.Type)}"`);
  const name = fixed?.name ?? legacyName;
  const office = type === "OFFICE_INCOME" || type === "OFFICE_EXPENSE";
  const transfer = type === "TRANSFER_IN" || type === "TRANSFER_OUT";
  return {
    legacyName,
    row: {
      id: v7(),
      name,
      type,
      // Q48, Q59, Q61, Q65: transfers, office and opening balance stay out of reports; office out of wealth
      in_reports: !(office || transfer || openingNames.has(name)),
      in_wealth: !office,
      active: true,
    },
  };
});
const categoryByName = new Map(categoryRows.map((c) => [c.legacyName, c.row]));

// ---------------------------------------------------------------- currencies and accounts

const currencyCode: Record<string, string> = { Rp: "IDR", $: "USD", IDR: "IDR", USD: "USD" };
const exchangeRows = records(legacyTabs.currency.rows, ["code", "rate"]).map((r) => ({
  id: v7(),
  code: text(r.code),
  name: text(r.name),
  symbol: text(r.symbol),
  rate: Number(r.rate),
}));

const accountType: Record<string, string> = { Debit: "BANK", Cash: "CASH", Tabungan: "SAVINGS", Kredit: "CREDIT_CARD" };
const legacyAccounts = records(legacyTabs.account.rows, ["Name", "Curr"]);
const accountRows = legacyAccounts.map((r) => {
  const name = text(r.Name);
  const type = accountType[text(r["Transfer Type"])];
  const curr = currencyCode[text(r.Curr)];
  if (!type) problems.push(`account "${name}": unknown type "${text(r["Transfer Type"])}"`);
  if (!curr) problems.push(`account "${name}": unknown currency "${text(r.Curr)}"`);
  const limit = text(r["Limit / Target"]) === "" ? null : Number(r["Limit / Target"]);
  // owner from the name (Q85): "Cash Suami" belongs to Suami; office and shared accounts have none
  const person = persons.find((p) => p !== "Bersama" && new RegExp(`\\b${p}\\b`).test(name)) ?? null;
  return {
    legacyName: name,
    legacyBalance: Number(r.Amount),
    row: {
      id: v7(),
      name,
      curr,
      type,
      person,
      credit_limit: type === "CREDIT_CARD" ? limit : null,
      target: type === "SAVINGS" ? limit : null,
      // the legacy Logo column is an IMAGE() formula that only shows #REF! outside the browser: dropped
      remarks: orNull(r.Remarks),
      active: r.Active === "" ? true : bool(r.Active),
    },
  };
});
const accountByName = new Map(accountRows.map((a) => [a.legacyName, a.row]));

const needAccount = (name: string, where: string) => {
  const account = accountByName.get(name);
  if (!account) problems.push(`${where}: unknown account "${name}"`);
  return account?.id ?? "";
};
const needCategory = (name: string, where: string) => {
  const category = categoryByName.get(name);
  if (!category) problems.push(`${where}: unknown category "${name}"`);
  return category?.id ?? "";
};

// ---------------------------------------------------------------- transactions (read first: links need them)

const legacyTx = legacyTabs.transaction.rows.filter((r) => /^\d{10}$/.test(text(r[0])));
// the real header row sits under the Table header and two summary rows of the legacy sheet
const header = legacyTabs.transaction.rows.find((r) => ["Person", "Category", "RecurringID"].every((h) => r.map(String).includes(h)));
if (!header) throw new Error("legacy Transaction header not found");
const col = (name: string) => {
  const i = header.map(String).indexOf(name);
  if (i < 0) throw new Error(`legacy Transaction column ${name} missing`);
  return i;
};
// the id and date columns lost their names in the dev copy (Id, x); the rest keep theirs
const C = {
  date: 1,
  person: col("Person"),
  category: col("Category"),
  description: col("Description"),
  amount: col("Amount"),
  account: col("Account"),
  recurring: col("RecurringID"),
  debt: col("DebtID"),
  analytics: col("AnalyticsAccount"),
  group: header.map(String).indexOf("GroupID"),
};

// ---------------------------------------------------------------- analytics accounts, debts, recurring

const analyticsLegacy = records(legacyTabs.analytics.rows, ["ID", "Name"]);
const analyticsRows = analyticsLegacy.map((r) => {
  const dates = legacyTx.filter((t) => text(t[C.analytics]) === text(r.ID)).map((t) => Number(t[C.date]));
  return {
    legacyId: text(r.ID),
    row: {
      id: v7(),
      name: text(r.Name),
      budget_idr: null,
      // the legacy tab has no dates: the span of its transactions
      start_date: dates.length ? serialDate(Math.min(...dates)) : null,
      end_date: null,
      active: true,
      remarks: null,
    },
  };
});
const analyticsById = new Map(analyticsRows.map((a) => [a.legacyId, a.row]));

const txIds = legacyTx.map(() => v7());

const debtRows = records(legacyTabs.debt.rows, ["ID", "Type"]).map((r) => {
  const type = text(r.Type) === "Hutang" ? "BORROWED" : text(r.Type) === "Piutang" ? "LENT" : null;
  if (!type) problems.push(`debt "${text(r.ID)}": unknown type "${text(r.Type)}"`);
  // the row that recorded the money lent or borrowed, on the debt's date, in the principal's direction (Q72);
  // without it that row would count as a repayment
  const initial = legacyTx.findIndex((t) => {
    if (text(t[C.debt]) !== text(r.ID) || Number(t[C.date]) !== Number(r.Date)) return false;
    const cat = categoryByName.get(text(t[C.category]));
    return cat ? signOf(cat.type) === (type === "LENT" ? -1 : 1) : false;
  });
  return {
    legacyId: text(r.ID),
    row: {
      id: v7(),
      date: serialDate(r.Date),
      type,
      name: text(r.Name),
      description: orNull(r.Description),
      amount: Number(r.Amount),
      account_app_id: needAccount(text(r.Account), `debt "${text(r.ID)}"`),
      initial_transaction_app_id: initial >= 0 ? txIds[initial] : null,
      remarks: null,
    },
  };
});
const debtById = new Map(debtRows.map((d) => [d.legacyId, d.row]));

const recurringRows = records(legacyTabs.recurring.rows, ["ID", "Name"]).map((r) => {
  const id = text(r.ID);
  // an installment: every payment of the bill is linked to the same single debt
  const debts = new Set(legacyTx.filter((t) => text(t[C.recurring]) === id).map((t) => text(t[C.debt])));
  const [onlyDebt] = [...debts];
  const type = text(r.Recurring_Type).toUpperCase();
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(type)) problems.push(`recurring "${id}": type "${type}"`);
  return {
    legacyId: id,
    row: {
      id: v7(),
      name: text(r.Name),
      amount: Number(r.Amount),
      is_variable: false,
      category_app_id: needCategory(text(r.Category), `recurring "${id}"`),
      account_app_id: needAccount(text(r.Account), `recurring "${id}"`),
      recurring_type: type,
      recurring_interval: 1,
      recurring_schedule: orNull(r.Recurring_Date),
      start_date: serialDate(r.Start_Date),
      end_date: serialDate(r.End_Date),
      remind_schedule: null,
      debt_app_id: debts.size === 1 && onlyDebt ? (debtById.get(onlyDebt)?.id ?? null) : null,
      remarks: orNull(r.Remarks),
    },
  };
});
const recurringById = new Map(recurringRows.map((r) => [r.legacyId, r.row]));

// ---------------------------------------------------------------- budgets: one row per run of equal months

const budgetLegacy = records(legacyTabs.budget.rows, ["Month", "Category", "Budget"])
  .map((r) => ({ month: serialDate(r.Month)!, category: text(r.Category), amount: Number(r.Budget) }))
  .sort((a, b) => a.category.localeCompare(b.category) || a.month.getTime() - b.month.getTime());
const budgetRows: Record<string, unknown>[] = [];
for (const b of budgetLegacy) {
  const start = new Date(Date.UTC(b.month.getUTCFullYear(), b.month.getUTCMonth(), 1));
  const end = new Date(Date.UTC(b.month.getUTCFullYear(), b.month.getUTCMonth() + 1, 0));
  const last = budgetRows.at(-1) as { category_app_id: string; amount_idr: number; end_date: Date } | undefined;
  const categoryId = needCategory(b.category, "budget");
  const continues =
    last &&
    last.category_app_id === categoryId &&
    last.amount_idr === b.amount &&
    last.end_date.getTime() + 86_400_000 === start.getTime();
  if (continues) last.end_date = end;
  else budgetRows.push({ id: v7(), category_app_id: categoryId, amount_idr: b.amount, start_date: start, end_date: end });
}

// ---------------------------------------------------------------- transactions

const groupOfLegacy = new Map<string, string>();
const txRows = legacyTx.map((t, i) => {
  const where = `transaction ${text(t[0])}`;
  const legacyGroup = C.group >= 0 ? text(t[C.group]) : "";
  if (legacyGroup && !groupOfLegacy.has(legacyGroup)) groupOfLegacy.set(legacyGroup, v7());
  const recurring = text(t[C.recurring]);
  const debt = text(t[C.debt]);
  const analytics = text(t[C.analytics]);
  const person = text(t[C.person]);
  if (!(persons as readonly string[]).includes(person)) problems.push(`${where}: person "${person}"`);
  const amount = cents(t[C.amount]);
  if (!(amount > 0)) problems.push(`${where}: amount ${amount}`);
  return {
    id: txIds[i],
    date: serialDate(t[C.date])!,
    person,
    category_app_id: needCategory(text(t[C.category]), where),
    description: orNull(t[C.description]),
    amount,
    account_app_id: needAccount(text(t[C.account]), where),
    recurring_app_id: recurring ? (recurringById.get(recurring)?.id ?? (problems.push(`${where}: recurring "${recurring}"`), null)) : null,
    debt_app_id: debt ? (debtById.get(debt)?.id ?? (problems.push(`${where}: debt "${debt}"`), null)) : null,
    analytics_account_app_id: analytics
      ? (analyticsById.get(analytics)?.id ?? (problems.push(`${where}: analytics "${analytics}"`), null))
      : null,
    group_id: legacyGroup ? groupOfLegacy.get(legacyGroup)! : null,
  };
});

// Legacy transfers were two loose rows. Pair them when the match is certain: on one date, exactly one
// transfer out and one transfer in of the same amount, on two different accounts, neither grouped yet.
const typeOfRow = (r: (typeof txRows)[number]) => [...categoryByName.values()].find((c) => c.id === r.category_app_id)?.type;
const loose = new Map<string, (typeof txRows)[number][]>();
for (const r of txRows) {
  const type = typeOfRow(r);
  if (r.group_id || (type !== "TRANSFER_IN" && type !== "TRANSFER_OUT")) continue;
  const key = `${r.date.getTime()}|${r.amount}`;
  loose.set(key, [...(loose.get(key) ?? []), r]);
}
let paired = 0;
for (const legs of loose.values()) {
  const outs = legs.filter((r) => typeOfRow(r) === "TRANSFER_OUT");
  const ins = legs.filter((r) => typeOfRow(r) === "TRANSFER_IN");
  if (outs.length === 1 && ins.length === 1 && outs[0].account_app_id !== ins[0].account_app_id) {
    outs[0].group_id = ins[0].group_id = v7();
    paired++;
  }
}

// every row must fall in a year spreadsheet (or the main one when there are none)
const covered = (d: Date) =>
  sheets.shards.length === 0 ||
  sheets.shards.some((s) => d.getUTCFullYear() >= s.years[0] && (s.years[1] === null || d.getUTCFullYear() <= s.years[1]));
const uncovered = txRows.filter((r) => !covered(r.date));
if (uncovered.length) {
  const years = [...new Set(uncovered.map((r) => r.date.getUTCFullYear()))].join(", ");
  problems.push(`${uncovered.length} transactions in ${years}: no year spreadsheet covers them (Settings → Spreadsheets)`);
}

// ---------------------------------------------------------------- report

const legacyCount = (name: keyof typeof legacyTabs) => legacyTabs[name].tab.title;
console.log(`Source ${source === target ? "= target spreadsheet" : "is a separate spreadsheet"}. Mode: ${DELETE ? "apply + delete legacy" : APPLY ? "apply" : "dry run"}.`);
console.table({
  exchange_rate: { from: legacyCount("currency"), rows: exchangeRows.length },
  category: { from: legacyCount("category"), rows: categoryRows.length },
  account: { from: legacyCount("account"), rows: accountRows.length },
  analytics_account: { from: legacyCount("analytics"), rows: analyticsRows.length },
  debt: { from: legacyCount("debt"), rows: debtRows.length },
  recurring: { from: legacyCount("recurring"), rows: recurringRows.length },
  budget: { from: legacyCount("budget"), rows: budgetRows.length },
  transaction: { from: legacyCount("transaction"), rows: txRows.length },
});
console.log(
  `Transfers: ${groupOfLegacy.size} legacy groups kept, ${paired} loose pairs linked. ` +
    `Debts with their opening row: ${debtRows.filter((d) => d.row.initial_transaction_app_id).length}. ` +
    `Bills linked to a debt: ${recurringRows.filter((r) => r.row.debt_app_id).length}.`,
);
if (problems.length) {
  console.error(`\n${problems.length} problem(s), nothing written:`);
  for (const p of problems.slice(0, 40)) console.error(`  - ${p}`);
  process.exit(1);
}

/** Balance per account from the new rows, signed by category type, in the account's currency. */
function balances(rows: { account_app_id: string; category_app_id: string; amount: number }[]) {
  const typeById = new Map([...categoryByName.values()].map((c) => [c.id, c.type]));
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.account_app_id, (out.get(r.account_app_id) ?? 0) + signOf(typeById.get(r.category_app_id)!) * r.amount);
  return out;
}
function compareBalances(rows: Parameters<typeof balances>[0]): boolean {
  const got = balances(rows);
  let ok = true;
  for (const a of accountRows) {
    const diff = Math.abs((got.get(a.row.id) ?? 0) - a.legacyBalance);
    if (diff > 0.01) {
      ok = false;
      console.error(`  balance differs: ${a.legacyName} new ${got.get(a.row.id) ?? 0} legacy ${a.legacyBalance}`);
    }
  }
  console.log(ok ? `Balances: all ${accountRows.length} accounts match the legacy sheet.` : "Balances: MISMATCH.");
  return ok;
}

if (!compareBalances(txRows)) process.exit(1);
if (!APPLY) {
  console.log("\nDry run only. Run with --apply to write.");
  process.exit(0);
}

// ---------------------------------------------------------------- write

const base = { idColumn: "app_id", healIds: true, generateId: v7, source: "table", create: false, migrate: false } as const;
const updatedAt = { type: "date", auto: "update" } as const;
const S = "string" as const;
const N = "number" as const;
const B = "boolean" as const;
const D = "date" as const;

const models = {
  exchange_rate: db.model("exchange_rate", { code: S, name: S, symbol: S, rate: N, updated_at: updatedAt }, base),
  category: db.model("category", { name: S, type: S, in_reports: B, in_wealth: B, active: B, updated_at: updatedAt }, base),
  account: db.model(
    "account",
    { name: S, curr: S, type: S, person: S, credit_limit: N, statement_day: N, due_day: N, target: N, logo: S, remarks: S, active: B, ...sheetFormulas.account, updated_at: updatedAt },
    base,
  ),
  analytics_account: db.model(
    "analytics_account",
    { name: S, budget_idr: N, start_date: D, end_date: D, active: B, remarks: S, ...sheetFormulas.analytics_account, updated_at: updatedAt },
    base,
  ),
  debt: db.model(
    "debt",
    { date: D, type: S, name: S, description: S, amount: N, account_app_id: S, initial_transaction_app_id: S, remarks: S, ...sheetFormulas.debt, updated_at: updatedAt },
    base,
  ),
  recurring: db.model(
    "recurring",
    { name: S, amount: N, is_variable: B, category_app_id: S, account_app_id: S, recurring_type: S, recurring_interval: N, recurring_schedule: S, start_date: D, end_date: D, remind_schedule: S, debt_app_id: S, remarks: S, ...sheetFormulas.recurring, updated_at: updatedAt },
    base,
  ),
  budget: db.model("budget", { category_app_id: S, amount_idr: N, start_date: D, end_date: D, updated_at: updatedAt }, base),
  transaction: db.model(
    "transaction",
    { date: D, person: S, category_app_id: S, description: S, amount: N, account_app_id: S, recurring_app_id: S, debt_app_id: S, analytics_account_app_id: S, group_id: S, source_type: S, source_app_id: S, ...sheetFormulas.transaction, updated_at: updatedAt },
    { ...base, partitionBy: "date" },
  ),
};

for (const [name, model] of Object.entries(models)) {
  const count = await (model as { count: () => Promise<number> }).count();
  if (count > 0) {
    console.error(`Table ${name} already holds ${count} row(s). The migration runs into empty Tables only.`);
    process.exit(1);
  }
}

const write = async (name: string, model: { createMany: (rows: never[]) => Promise<unknown[]> }, rows: unknown[]) => {
  await model.createMany(rows as never[]);
  console.log(`wrote ${name}: ${rows.length}`);
};
await write("exchange_rate", models.exchange_rate, exchangeRows);
await write("category", models.category, categoryRows.map((c) => c.row));
await write("account", models.account, accountRows.map((a) => a.row));
await write("analytics_account", models.analytics_account, analyticsRows.map((a) => a.row));
await write("debt", models.debt, debtRows.map((d) => d.row));
await write("recurring", models.recurring, recurringRows.map((r) => r.row));
await write("budget", models.budget, budgetRows);
await write("transaction", models.transaction, txRows);

// read back and check again from what the sheet now holds
const stored = (await models.transaction.findMany({ fresh: true })) as { account_app_id: string; category_app_id: string; amount: number }[];
console.log(`read back transaction: ${stored.length}`);
if (stored.length !== txRows.length || !compareBalances(stored)) {
  console.error("Check after writing failed. Legacy tabs are kept.");
  process.exit(1);
}

// ---------------------------------------------------------------- delete the legacy tabs (dev copy only)

if (DELETE) {
  if (source !== target) {
    console.error("The legacy tabs are in a separate spreadsheet: they are never deleted by this script.");
    process.exit(1);
  }
  const doomed = Object.values(legacyTabs).map((t) => t.tab);
  await legacy.batchUpdate(doomed.map((t) => ({ deleteSheet: { sheetId: t.sheetId } })));
  console.log(`deleted legacy tabs: ${doomed.map((t) => t.title).join(", ")}`);
}
