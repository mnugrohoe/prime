import { tidyDescription } from "./transaction.text";
import { toCalendarDate } from "@/lib/dates";
import { isOffice, isTransfer, signOf, type Currency, type Person, type TransactionType } from "@/lib/domain";
import { modeOf } from "@/features/categories/category.rules";
import type { SplitInput, TransactionFilter, TransactionInput, TransferInput } from "./transaction.schema";

// Pure rules of the transaction entity. No Sheets or Supabase calls, so they can be tested alone.

/** A row as the app writes it (snake_case, the tab's columns). Formula columns are never written. */
export interface TransactionWrite {
  date: Date;
  person: Person;
  category_app_id: string;
  account_app_id: string;
  amount: number;
  description: string | null;
  recurring_app_id: string | null;
  debt_app_id: string | null;
  analytics_account_app_id: string | null;
  group_id: string | null;
}

/** A row as read from the tab, the fields the app uses. `id` is the `app_id` column (gsheet-orm idColumn). */
export interface TransactionRead extends TransactionWrite {
  id: string;
  source_type: "FUEL_LOG" | "MAINTENANCE_LOG" | null;
  source_app_id: string | null;
  updated_at: Date | null;
}

/** The transaction as screens see it. */
export interface Transaction {
  appId: string;
  date: Date;
  person: Person;
  categoryAppId: string;
  accountAppId: string;
  amount: number;
  description: string;
  recurringAppId: string | null;
  debtAppId: string | null;
  analyticsAccountAppId: string | null;
  groupId: string | null;
  sourceType: TransactionRead["source_type"];
  sourceAppId: string | null;
  updatedAt: Date | null;
}

const blank = (text: string) => tidyDescription(text) || null;

export function toWrite(input: TransactionInput, groupId: string | null = null): TransactionWrite {
  return {
    date: toCalendarDate(input.date),
    person: input.person,
    category_app_id: input.categoryAppId,
    account_app_id: input.accountAppId,
    amount: input.amount,
    description: blank(input.description),
    recurring_app_id: input.recurringAppId,
    debt_app_id: input.debtAppId,
    analytics_account_app_id: input.analyticsAccountAppId,
    group_id: groupId,
  };
}

export function fromRead(row: TransactionRead): Transaction {
  return {
    appId: row.id,
    date: row.date,
    person: row.person,
    categoryAppId: row.category_app_id,
    accountAppId: row.account_app_id,
    amount: row.amount,
    description: row.description ?? "",
    recurringAppId: row.recurring_app_id,
    debtAppId: row.debt_app_id,
    analyticsAccountAppId: row.analytics_account_app_id,
    groupId: row.group_id,
    sourceType: row.source_type,
    sourceAppId: row.source_app_id,
    updatedAt: row.updated_at,
  };
}

/** What a row does in a transfer: money leaving, money arriving, or a fee paid for it (an expense). */
export type TransferRole = "out" | "in" | "fee";

/** One row of a transfer to write, with its role and, when the transfer is edited, the row it already is. */
export interface TransferLeg {
  role: TransferRole;
  appId?: string;
  write: TransactionWrite;
}

/**
 * The rows of a transfer, sharing one group_id (10: 3.2 #5, #6; owner 2026-12-05): one Transfer Out row
 * per source, one Transfer In row per destination, one expense row per fee. A line without text of its
 * own takes the transfer's.
 */
export function transferLegs(input: TransferInput, groupId: string): TransferLeg[] {
  const common = {
    date: toCalendarDate(input.date),
    person: input.person,
    recurring_app_id: null,
    debt_app_id: null,
    analytics_account_app_id: null,
    group_id: groupId,
  };
  const text = blank(input.description);
  const side = (role: "out" | "in", category: string) => (line: TransferInput["from"][number]): TransferLeg => ({
    role,
    appId: line.appId,
    write: {
      ...common,
      description: blank(line.description) ?? text,
      account_app_id: line.accountAppId,
      category_app_id: category,
      amount: line.amount,
    },
  });
  return [
    ...input.from.map(side("out", input.outCategoryAppId)),
    ...input.to.map(side("in", input.inCategoryAppId)),
    ...input.fees.map((fee): TransferLeg => ({
      role: "fee",
      appId: fee.appId,
      write: {
        ...common,
        description: blank(fee.description) ?? text,
        account_app_id: fee.accountAppId,
        category_app_id: fee.categoryAppId,
        amount: fee.amount,
      },
    })),
  ];
}

const cents = (n: number) => Math.round(n * 100);

/**
 * Whether the money that leaves equals the money that arrives (owner 2026-12-05). In one currency the
 * sums of the out and in rows must match; fees are paid on top and never count. Two currencies are
 * only allowed one source to one destination, where both real amounts stand (the rate is implied).
 * Null when fine, else the reason.
 */
export function transferBalance(
  legs: { role: TransferRole; amount: number; currency: Currency | undefined }[],
): "unbalanced" | "currencies" | null {
  const outs = legs.filter((leg) => leg.role === "out");
  const ins = legs.filter((leg) => leg.role === "in");
  const currencies = new Set([...outs, ...ins].map((leg) => leg.currency));
  if (currencies.size > 1) return outs.length === 1 && ins.length === 1 ? null : "currencies";
  const total = (list: typeof legs) => list.reduce((sum, leg) => sum + cents(leg.amount), 0);
  return total(outs) === total(ins) ? null : "unbalanced";
}

/** The role of a row in a transfer group by its category type; null when it cannot be part of one. */
export function transferRoleOf(type: TransactionType | undefined): TransferRole | null {
  if (type === "TRANSFER_OUT") return "out";
  if (type === "TRANSFER_IN") return "in";
  if (type === "EXPENSE") return "fee";
  return null;
}

/** The lines of a split purchase, sharing one group_id (10: 3.2 #7). A line without text takes the purchase's. */
export function splitLines(input: SplitInput, groupId: string): TransactionWrite[] {
  return input.lines.map((line) => ({
    date: toCalendarDate(input.date),
    person: input.person,
    category_app_id: line.categoryAppId,
    account_app_id: line.accountAppId,
    amount: line.amount,
    description: blank(line.description) ?? blank(input.description),
    recurring_app_id: null,
    debt_app_id: null,
    analytics_account_app_id: null,
    group_id: groupId,
  }));
}

/**
 * How a group (rows sharing a group_id) is edited as one (owner, 2026-12-05): a "transfer" has at least
 * one Transfer Out and one Transfer In row, and any other rows are expenses (fees paid for it); one
 * source may go to several destinations, or several to one. A "split" is 2 to 20 rows of one entry mode
 * (all expenses, all income or all office). Anything else, or a group made by a log, is null and its
 * rows are edited one by one. `types` are the rows' category types (undefined when unknown).
 * Whether a transfer's amounts balance is checked on save (transferBalance), not here.
 */
export function groupShape(types: (TransactionType | undefined)[], linkedToLog: boolean): "transfer" | "split" | null {
  if (linkedToLog || types.length < 2 || types.length > 20 || types.some((t) => t === undefined)) return null;
  const known = types as TransactionType[];
  if (known.some(isTransfer)) {
    const roles = known.map(transferRoleOf);
    return roles.includes("out") && roles.includes("in") && !roles.includes(null) ? "transfer" : null;
  }
  const mode = modeOf(known[0]!);
  return known.every((t) => modeOf(t) === mode) ? "split" : null;
}

/**
 * A row made by a fuel or maintenance log is changed through that log, not here (Q63).
 * Screens offer the log instead (`LINKED`).
 */
export function isLinkedToLog(row: Pick<TransactionRead, "source_type">): boolean {
  return row.source_type !== null;
}

/** Inclusive `to` as the start of the next day, for a `lt` comparison on calendar dates. */
function dayAfter(date: Date): Date {
  const next = toCalendarDate(date);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

/**
 * The date part of a filter as a gsheet-orm `where` on `date`, so only the year spreadsheets that can
 * match are read; the rest is a row test applied after (text, links, person, amount).
 */
export function filterParts(filter: TransactionFilter): {
  dateWhere: { gte?: Date; lt?: Date } | undefined;
  matches: (row: TransactionRead) => boolean;
} {
  const dateWhere =
    filter.from || filter.to
      ? {
          ...(filter.from ? { gte: toCalendarDate(filter.from) } : {}),
          ...(filter.to ? { lt: dayAfter(filter.to) } : {}),
        }
      : undefined;
  const text = filter.text?.toLowerCase();
  const matches = (row: TransactionRead) =>
    (!filter.categoryAppIds?.length || filter.categoryAppIds.includes(row.category_app_id)) &&
    (!filter.accountAppIds?.length || filter.accountAppIds.includes(row.account_app_id)) &&
    (!filter.persons?.length || filter.persons.includes(row.person)) &&
    !filter.notCategoryAppIds?.includes(row.category_app_id) &&
    !filter.notAccountAppIds?.includes(row.account_app_id) &&
    !filter.notPersons?.includes(row.person) &&
    (filter.minAmount === undefined || row.amount >= filter.minAmount) &&
    (filter.maxAmount === undefined || row.amount <= filter.maxAmount) &&
    (!text || (row.description ?? "").toLowerCase().includes(text));
  return { dateWhere, matches };
}

/** What all rows together say: per account its balance and row count, per category its use count. */
export interface Ledger {
  /**
   * Per account: the balance as of `asOf` (rows dated later are left out, owner audit 2026-12-18,
   * docs/23-REDESIGN.md §2.1), the row count, and the signed sum and count of the later rows (scheduled).
   */
  accounts: Record<string, { balance: number; rowCount: number; scheduled?: number; scheduledCount?: number }>;
  categoryUse: Record<string, number>;
  /** Signed amounts in the account currency, per analytics account and account. */
  analytics: Record<string, Record<string, number>>;
  /** Income and expense in the account currency, by month ("2026-12") and account. Transfers and categories outside reports (an opening balance) are left out. */
  months: Record<string, Record<string, { income: number; expense: number }>>;
  /** Income less expense in the account currency, by day ("2026-12-07") and account: Home's running net. Same rows as `months`. */
  days: Record<string, Record<string, number>>;
  /**
   * Every row by month ("2026-12") and account, in the account currency: what came in and went out
   * (transfers included, both positive) and the signed sum of the rows that count towards wealth.
   */
  flows: Record<string, Record<string, MonthFlow>>;
  /** Expense in the account currency, by month ("2026-12"), category and account: Home's spending and budgets. Same rows as `months`. */
  spending: Record<string, Record<string, Record<string, number>>>;
  /** The rows that pay a recurring bill, by bill: day ("2026-12-07") and amount, for the bill's rules. */
  payments: Record<string, { day: string; amount: number }[]>;
  /** The rows that point to a debt, by debt, in the account currency; `income` from the category type (Q66). */
  debts: Record<string, DebtRow[]>;
}

/** One row linked to a debt: money in (income) or out, for the debt rules (features/debts). */
export interface DebtRow {
  appId: string;
  day: string;
  amount: number;
  accountAppId: string;
  income: boolean;
  description: string | null;
}

export interface MonthFlow {
  in: number;
  out: number;
  wealth: number;
  /**
   * What the account earned or lost by itself: income and expense that count in reports, so neither money
   * moved between accounts nor an opening balance (a savings account's gain, owner 2026-12-08).
   */
  gain: number;
}

/**
 * Sums the rows by the sign of their category's type (docs/04-DATABASE.md §5). A row whose category
 * is unknown is counted with the expense sign, as the sheet formula does, so balances match the sheet,
 * and it counts towards wealth, as it counts in the balance.
 */
export function summarize(
  rows: (Pick<TransactionRead, "date" | "account_app_id" | "category_app_id" | "amount" | "analytics_account_app_id"> &
    Partial<Pick<TransactionRead, "recurring_app_id" | "debt_app_id" | "id" | "description">>)[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
  inWealth: (categoryAppId: string) => boolean | undefined = () => true,
  inReports: (categoryAppId: string) => boolean | undefined = () => true,
  /** `yyyy-MM-dd`: rows dated after it count as scheduled, not in a balance or in wealth. Left out, every row counts. */
  asOf?: string,
): Ledger {
  const ledger: Ledger = { accounts: {}, categoryUse: {}, analytics: {}, months: {}, days: {}, flows: {}, spending: {}, payments: {}, debts: {} };
  for (const row of rows) {
    const type = typeOf(row.category_app_id);
    const signed = (type ? signOf(type) : -1) * row.amount;
    const account = (ledger.accounts[row.account_app_id] ??= { balance: 0, rowCount: 0 });
    // calendar dates are stored at UTC midnight, as lib/dates.ts monthRange reads them
    const later = asOf !== undefined && row.date.toISOString().slice(0, 10) > asOf;
    if (later) {
      account.scheduled = (account.scheduled ?? 0) + signed;
      account.scheduledCount = (account.scheduledCount ?? 0) + 1;
    } else account.balance += signed;
    account.rowCount += 1;
    ledger.categoryUse[row.category_app_id] = (ledger.categoryUse[row.category_app_id] ?? 0) + 1;
    if (row.analytics_account_app_id) {
      const byAccount = (ledger.analytics[row.analytics_account_app_id] ??= {});
      byAccount[row.account_app_id] = (byAccount[row.account_app_id] ?? 0) + signed;
    }
    const monthKey = row.date.toISOString().slice(0, 7);
    const flow = ((ledger.flows[monthKey] ??= {})[row.account_app_id] ??= { in: 0, out: 0, wealth: 0, gain: 0 });
    if (signed >= 0) flow.in += signed;
    else flow.out -= signed;
    if (!later && (inWealth(row.category_app_id) ?? true)) flow.wealth += signed;
    // income and spending count only categories in reports: an opening balance moves the balance, never Home's income,
    // cash flow or a budget (docs/01-PRD.md, Q48; audit A3, 2026-12-17)
    const reported = (type === "INCOME" || type === "EXPENSE") && (inReports(row.category_app_id) ?? true);
    if (reported) flow.gain += signed;
    if (reported) {
      const month = (ledger.months[monthKey] ??= {});
      const sums = (month[row.account_app_id] ??= { income: 0, expense: 0 });
      const day = (ledger.days[row.date.toISOString().slice(0, 10)] ??= {});
      day[row.account_app_id] = (day[row.account_app_id] ?? 0) + (type === "INCOME" ? row.amount : -row.amount);
      if (type === "INCOME") sums.income += row.amount;
      else {
        sums.expense += row.amount;
        const byAccount = ((ledger.spending[monthKey] ??= {})[row.category_app_id] ??= {});
        byAccount[row.account_app_id] = (byAccount[row.account_app_id] ?? 0) + row.amount;
      }
    }
    if (row.recurring_app_id) {
      (ledger.payments[row.recurring_app_id] ??= []).push({ day: row.date.toISOString().slice(0, 10), amount: row.amount });
    }
    if (row.debt_app_id) {
      (ledger.debts[row.debt_app_id] ??= []).push({
        appId: row.id ?? "",
        day: row.date.toISOString().slice(0, 10),
        amount: row.amount,
        accountAppId: row.account_app_id,
        income: signed > 0,
        description: row.description ?? null,
      });
    }
  }
  return ledger;
}

/** Money in and out of a set of rows, by month and by day, for the list's Graph and Calendar modes. */
export interface FlowSummary {
  /** Oldest first: `yyyy-MM`, in IDR. */
  months: { month: string; in: number; out: number }[];
  /** `yyyy-MM-dd`, in IDR, with the number of rows. */
  days: Record<string, { in: number; out: number; count: number }>;
}

/**
 * Sums the rows in IDR by the sign of their category's type. Transfers are left out: they only move money
 * between accounts, and counting both legs would show money that never came in or went out.
 */
export function flowSummary(
  rows: Pick<TransactionRead, "date" | "account_app_id" | "category_app_id" | "amount">[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
  toIdr: (accountAppId: string, amount: number) => number,
): FlowSummary {
  const months = new Map<string, { in: number; out: number }>();
  const days: FlowSummary["days"] = {};
  for (const row of rows) {
    const type = typeOf(row.category_app_id);
    if (type && isTransfer(type)) continue;
    const value = toIdr(row.account_app_id, row.amount);
    const adds = type ? signOf(type) > 0 : false;
    const day = row.date.toISOString().slice(0, 10);
    const month = months.get(day.slice(0, 7)) ?? { in: 0, out: 0 };
    const ofDay = (days[day] ??= { in: 0, out: 0, count: 0 });
    if (adds) {
      month.in += value;
      ofDay.in += value;
    } else {
      month.out += value;
      ofDay.out += value;
    }
    ofDay.count += 1;
    months.set(day.slice(0, 7), month);
  }
  return {
    months: [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, sums]) => ({ month, in: Math.round(sums.in), out: Math.round(sums.out) })),
    days,
  };
}

/** New office entries are tagged to the analytics account of this name (owner, 2026-12-14). */
const OFFICE_ANALYTICS = "office balance";

export function officeAnalyticsId(type: TransactionType | undefined, accounts: { appId: string; name: string; active: boolean }[]): string | null {
  if (!type || !isOffice(type)) return null;
  return accounts.find((a) => a.active && a.name.trim().toLowerCase() === OFFICE_ANALYTICS)?.appId ?? null;
}
