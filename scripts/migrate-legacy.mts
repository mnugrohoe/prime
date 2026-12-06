// `pnpm migrate-legacy [--apply] [--delete-legacy] [--source <id>]... [--shards-from-env] [--create-tables]`
// (F13, docs/04-DATABASE.md §7).
//
// Moves the legacy layout (Transaction, Category, Account, ExchangeRate, Recurring, Debt, Analytics
// Account, Budgeting) into the Prime Tables of the spreadsheets set in Settings (app_settings.sheets).
//   (no flag)          dry run: reads, maps, checks, prints counts. Writes nothing.
//   --apply            writes, then compares every account balance with the newest legacy file.
//   --delete-legacy    after a passing check, deletes the legacy tabs. Only when they sit in the target
//                      spreadsheet (the development copy); a separate legacy file is never touched.
//   --source <id>      a legacy file to read; repeat it for one file per year, oldest first. Without it
//                      the target spreadsheet itself is read.
//   --shards-from-env  take the spreadsheets from GSHEET_SPREADSHEET_SHARDS (JSON list of
//                      {spreadsheetId, years, label}) instead of Settings, for a deployment whose
//                      Supabase does not exist yet. Run with `--env-file=.env.production`.
//   --create-tables    create the Tables that do not exist yet (debt, recurring, budget have no app
//                      model, so `pnpm sheets:setup` does not make them).
//
// Several legacy files: categories, accounts, debts, bills and analytics accounts come from the newest
// file, plus any only an older file has (accounts then inactive). Transactions and budgets come from
// every file. A later file's opening-balance rows on an account that already has rows in an earlier
// file only carried the old year's balance over, so they are dropped (the true baseline stays).
// Refuses to write into Tables that already hold rows, so it cannot run twice.
// Prints names and counts only, never secrets.

import { createClient } from "@supabase/supabase-js";
import { GSheetDB, type SheetMeta } from "@mnugrohoe/gsheet-orm";
import { v7 } from "uuid";
import { sheetFormulas } from "./lib/legacy-sheet-formulas.ts";
import { persons, signOf, type TransactionType } from "../lib/domain.ts";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply") || args.includes("--delete-legacy");
const DELETE = args.includes("--delete-legacy");
const FROM_ENV = args.includes("--shards-from-env");
const CREATE = args.includes("--create-tables");
const sourceArgs = args.flatMap((a, i) => (a === "--source" && args[i + 1] ? [args[i + 1]] : []));

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in the env file`);
  return value;
};

// ---------------------------------------------------------------- settings and clients

type Shard = { spreadsheetId: string; years: [number, number | null]; label?: string };
type Sheets = { spreadsheetId: string | null; shards: Shard[] };

async function settingFromSupabase(): Promise<Sheets> {
  const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.from("app_settings").select("value").eq("key", "sheets").single();
  if (error) throw error;
  return data.value as Sheets;
}
const sheets: Sheets = FROM_ENV
  ? { spreadsheetId: null, shards: JSON.parse(env("GSHEET_SPREADSHEET_SHARDS")) as Shard[] }
  : await settingFromSupabase();
const target = sheets.spreadsheetId ?? sheets.shards.find((s) => s.years[1] === null)?.spreadsheetId;
if (!target) throw new Error("No spreadsheet in Settings → Spreadsheets.");
const sourceIds = sourceArgs.length ? sourceArgs : [target];

const db = new GSheetDB({
  spreadsheetId: target,
  shards: sheets.shards.length ? sheets.shards : undefined,
  credentials: { clientEmail: env("GOOGLE_SERVICE_ACCOUNT_EMAIL"), privateKey: env("GOOGLE_PRIVATE_KEY") },
});

// ---------------------------------------------------------------- read the legacy tabs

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

/** One legacy transaction row, by column name. */
type LegacyTx = {
  source: number;
  legacyId: string;
  date: number;
  person: string;
  category: string;
  description: unknown;
  amount: unknown;
  account: string;
  recurring: string;
  debt: string;
  analytics: string;
  group: string;
};

async function readSource(id: string, index: number) {
  const api = db.apiFor(id);
  const list: SheetMeta[] = await api.listSheets();
  /** First tab that exists among the names the legacy file used (renamed `legacy_*` / `config_*` in place). */
  const readTab = async (names: string[]) => {
    const tab = list.find((s) => names.includes(s.title));
    if (!tab) throw new Error(`Legacy tab not found in source ${index + 1}: ${names.join(" or ")}`);
    return { tab, rows: ((await api.getValues(`'${tab.title}'!A1:Z`)) ?? []) as unknown[][] };
  };
  const tabs = {
    category: await readTab(["config_category", "Category"]),
    account: await readTab(["config_account", "Account"]),
    currency: await readTab(["currency", "ExchangeRate"]),
    analytics: await readTab(["legacy_analytics_account", "Analytics Account", "analytics_account"]),
    debt: await readTab(["hutang_piutang", "Debt"]),
    recurring: await readTab(["recurring_trans", "Recurring"]),
    budget: await readTab(["Budgeting"]),
    transaction: await readTab(["legacy_Transaction", "Transaction"]),
    person: await readTab(["config_person", "Person"]),
  };
  // the real header row sits under the Table header and two summary rows of the legacy sheet
  const header = tabs.transaction.rows.find((r) => ["Person", "Category", "RecurringID"].every((h) => r.map(String).includes(h)));
  if (!header) throw new Error(`legacy Transaction header not found in source ${index + 1}`);
  const col = (name: string) => {
    const i = header.map(String).indexOf(name);
    if (i < 0) throw new Error(`legacy Transaction column ${name} missing in source ${index + 1}`);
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
  const transactions: LegacyTx[] = tabs.transaction.rows
    .filter((r) => /^\d{10}$/.test(text(r[0])))
    .map((t) => ({
      source: index,
      legacyId: text(t[0]),
      date: Number(t[C.date]),
      person: text(t[C.person]),
      category: text(t[C.category]),
      description: t[C.description],
      amount: t[C.amount],
      account: text(t[C.account]),
      recurring: text(t[C.recurring]),
      debt: text(t[C.debt]),
      analytics: text(t[C.analytics]),
      group: C.group >= 0 ? text(t[C.group]) : "",
    }));
  return { id, tabs, transactions };
}

const sources: Awaited<ReturnType<typeof readSource>>[] = [];
for (const [i, id] of sourceIds.entries()) sources.push(await readSource(id, i));
const newest = sources.at(-1)!;

/** Records of one legacy tab: the newest file's first, then those only older files have (by `key`). */
function merged(tab: keyof typeof newest.tabs, must: string[], key: string) {
  const seen = new Set<string>();
  const out: { record: Record<string, unknown>; source: number }[] = [];
  for (let s = sources.length - 1; s >= 0; s--) {
    for (const record of records(sources[s].tabs[tab].rows, must)) {
      const k = text(record[key]);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ record, source: s });
    }
  }
  return out;
}

const problems: string[] = [];
const latest = sources.length - 1;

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
const legacyOpening = new Set(["Opening Ballance Plus", "Opening Ballance Min"]);

const categoryRows = merged("category", ["Name", "Type"], "Name").map(({ record: r, source }) => {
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
      // a category only an older file has is kept for its rows, but no longer offered
      active: source === latest || fixed !== undefined,
    },
  };
});
const categoryByName = new Map(categoryRows.map((c) => [c.legacyName, c.row]));

// ---------------------------------------------------------------- currencies and accounts

const currencyCode: Record<string, string> = { Rp: "IDR", $: "USD", IDR: "IDR", USD: "USD" };
const exchangeRows = records(newest.tabs.currency.rows, ["code", "rate"]).map((r) => ({
  id: v7(),
  code: text(r.code),
  name: text(r.name),
  symbol: text(r.symbol),
  rate: Number(r.rate),
}));

const accountType: Record<string, string> = { Debit: "BANK", Cash: "CASH", Tabungan: "SAVINGS", Kredit: "CREDIT_CARD" };
const accountRows = merged("account", ["Name", "Curr"], "Name").map(({ record: r, source }) => {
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
    // the balance the legacy file of this account's newest appearance shows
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
      active: source === latest && (r.Active === "" ? true : bool(r.Active)),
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

// A later file opens each account with the balance the earlier file closed with. With the earlier
// file's rows migrated too, those carry-over rows would count that balance twice.
const hasEarlierRows = (t: LegacyTx) =>
  sources.slice(0, t.source).some((s) => s.transactions.some((e) => e.account === t.account));
const allTx = sources.flatMap((s) => s.transactions);
const bridge = allTx.filter((t) => t.source > 0 && legacyOpening.has(t.category) && hasEarlierRows(t));
const legacyTx = allTx.filter((t) => !bridge.includes(t));

// ---------------------------------------------------------------- analytics accounts, debts, recurring

const analyticsRows = merged("analytics", ["ID", "Name"], "ID").map(({ record: r }) => {
  const dates = legacyTx.filter((t) => t.analytics === text(r.ID)).map((t) => t.date);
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

const debtRows = merged("debt", ["ID", "Type"], "ID").map(({ record: r }) => {
  const type = text(r.Type) === "Hutang" ? "BORROWED" : text(r.Type) === "Piutang" ? "LENT" : null;
  if (!type) problems.push(`debt "${text(r.ID)}": unknown type "${text(r.Type)}"`);
  // the row that recorded the money lent or borrowed, on the debt's date, in the principal's direction (Q72);
  // without it that row would count as a repayment
  const initial = legacyTx.findIndex((t) => {
    if (t.debt !== text(r.ID) || t.date !== Number(r.Date)) return false;
    const cat = categoryByName.get(t.category);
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

const recurringRows = merged("recurring", ["ID", "Name"], "ID").map(({ record: r }) => {
  const id = text(r.ID);
  // an installment: every payment of the bill is linked to the same single debt
  const debts = new Set(legacyTx.filter((t) => t.recurring === id).map((t) => t.debt));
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

// every file's months; the same category and month in two files keeps the newer file's amount
const budgetByKey = new Map<string, { month: Date; category: string; amount: number }>();
for (const s of sources) {
  for (const r of records(s.tabs.budget.rows, ["Month", "Category", "Budget"])) {
    const b = { month: serialDate(r.Month)!, category: text(r.Category), amount: Number(r.Budget) };
    budgetByKey.set(`${b.category}|${b.month.getTime()}`, b);
  }
}
const budgetLegacy = [...budgetByKey.values()].sort(
  (a, b) => a.category.localeCompare(b.category) || a.month.getTime() - b.month.getTime(),
);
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
  const where = `transaction ${t.legacyId}${sources.length > 1 ? ` (source ${t.source + 1})` : ""}`;
  // group ids are only unique within one legacy file
  const legacyGroup = t.group ? `${t.source}|${t.group}` : "";
  if (legacyGroup && !groupOfLegacy.has(legacyGroup)) groupOfLegacy.set(legacyGroup, v7());
  if (!(persons as readonly string[]).includes(t.person)) problems.push(`${where}: person "${t.person}"`);
  const amount = cents(t.amount);
  if (!(amount > 0)) problems.push(`${where}: amount ${amount}`);
  return {
    id: txIds[i],
    date: serialDate(t.date)!,
    person: t.person,
    category_app_id: needCategory(t.category, where),
    description: orNull(t.description),
    amount,
    account_app_id: needAccount(t.account, where),
    recurring_app_id: t.recurring
      ? (recurringById.get(t.recurring)?.id ?? (problems.push(`${where}: recurring "${t.recurring}"`), null))
      : null,
    debt_app_id: t.debt ? (debtById.get(t.debt)?.id ?? (problems.push(`${where}: debt "${t.debt}"`), null)) : null,
    analytics_account_app_id: t.analytics
      ? (analyticsById.get(t.analytics)?.id ?? (problems.push(`${where}: analytics "${t.analytics}"`), null))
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

const from = (name: keyof typeof newest.tabs) => sources.map((s) => s.tabs[name].tab.title).join(" + ");
console.log(
  `Sources: ${sources.length} (${sourceIds.length === 1 && sourceIds[0] === target ? "the target spreadsheet" : "legacy files, oldest first"}). ` +
    `Spreadsheets from ${FROM_ENV ? "GSHEET_SPREADSHEET_SHARDS" : "Settings"}. Mode: ${DELETE ? "apply + delete legacy" : APPLY ? "apply" : "dry run"}.`,
);
console.table({
  exchange_rate: { from: newest.tabs.currency.tab.title, rows: exchangeRows.length },
  category: { from: from("category"), rows: categoryRows.length },
  account: { from: from("account"), rows: accountRows.length },
  analytics_account: { from: from("analytics"), rows: analyticsRows.length },
  debt: { from: from("debt"), rows: debtRows.length },
  recurring: { from: from("recurring"), rows: recurringRows.length },
  budget: { from: from("budget"), rows: budgetRows.length },
  transaction: { from: from("transaction"), rows: txRows.length },
});
if (sources.length > 1) {
  console.log(
    `Per file: ${sources.map((s, i) => `source ${i + 1} ${s.transactions.length} rows`).join(", ")}. ` +
      `Carry-over opening rows dropped: ${bridge.length}. ` +
      `Kept from older files only: ${categoryRows.filter((c) => !c.row.active).length} categories, ${accountRows.filter((a) => !a.row.active).length} inactive accounts.`,
  );
}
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

const base = { idColumn: "app_id", healIds: true, generateId: v7, source: "table", create: CREATE, migrate: false } as const;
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
  if (sources.length !== 1 || sources[0].id !== target) {
    console.error("The legacy tabs are in a separate spreadsheet: they are never deleted by this script.");
    process.exit(1);
  }
  const doomed = Object.values(newest.tabs).map((t) => t.tab);
  await db.apiFor(target).batchUpdate(doomed.map((t) => ({ deleteSheet: { sheetId: t.sheetId } })));
  console.log(`deleted legacy tabs: ${doomed.map((t) => t.title).join(", ")}`);
}
