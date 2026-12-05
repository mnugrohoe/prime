import { toCalendarDate } from "@/lib/dates";
import { isTransfer, signOf, type Person, type TransactionType } from "@/lib/domain";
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

const blank = (text: string) => (text.trim() === "" ? null : text.trim());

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

/** The two legs of a transfer, sharing one group_id: out of one account, into the other (10: 3.2 #5, #6). */
export function transferLegs(input: TransferInput, groupId: string): [TransactionWrite, TransactionWrite] {
  const common = {
    date: toCalendarDate(input.date),
    person: input.person,
    description: blank(input.description),
    recurring_app_id: null,
    debt_app_id: null,
    analytics_account_app_id: null,
    group_id: groupId,
  };
  return [
    { ...common, account_app_id: input.fromAccountAppId, category_app_id: input.outCategoryAppId, amount: input.amountOut },
    { ...common, account_app_id: input.toAccountAppId, category_app_id: input.inCategoryAppId, amount: input.amountIn },
  ];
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
 * How a group (rows sharing a group_id) is edited as one (owner, 2026-12-05): a "transfer" is
 * exactly one Transfer Out and one Transfer In row, a "split" is 2 to 20 rows of one entry mode
 * (all expenses, all income or all office). Anything else, or a group made by a log, is null and
 * its rows are edited one by one. `types` are the rows' category types (undefined when unknown).
 */
export function groupShape(types: (TransactionType | undefined)[], linkedToLog: boolean): "transfer" | "split" | null {
  if (linkedToLog || types.length < 2 || types.length > 20 || types.some((t) => t === undefined)) return null;
  const known = types as TransactionType[];
  if (known.length === 2 && known.includes("TRANSFER_OUT") && known.includes("TRANSFER_IN")) return "transfer";
  if (known.some(isTransfer)) return null;
  const mode = modeOf(known[0]!);
  return known.every((t) => modeOf(t) === mode) ? "split" : null;
}

/**
 * A row made by a fuel or maintenance log is changed through that log, not here (Q63).
 * Screens open the log instead (`LINKED`).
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
    (!filter.person || row.person === filter.person) &&
    (filter.minAmount === undefined || row.amount >= filter.minAmount) &&
    (filter.maxAmount === undefined || row.amount <= filter.maxAmount) &&
    (!text || (row.description ?? "").toLowerCase().includes(text));
  return { dateWhere, matches };
}

/** What all rows together say: per account its balance and row count, per category its use count. */
export interface Ledger {
  accounts: Record<string, { balance: number; rowCount: number }>;
  categoryUse: Record<string, number>;
  /** Signed amounts in the account currency, per analytics account and account. */
  analytics: Record<string, Record<string, number>>;
}

/**
 * Sums the rows by the sign of their category's type (docs/04-DATABASE.md §5). A row whose category
 * is unknown is counted with the expense sign, as the sheet formula does, so balances match the sheet.
 */
export function summarize(
  rows: Pick<TransactionRead, "account_app_id" | "category_app_id" | "amount" | "analytics_account_app_id">[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
): Ledger {
  const ledger: Ledger = { accounts: {}, categoryUse: {}, analytics: {} };
  for (const row of rows) {
    const type = typeOf(row.category_app_id);
    const signed = (type ? signOf(type) : -1) * row.amount;
    const account = (ledger.accounts[row.account_app_id] ??= { balance: 0, rowCount: 0 });
    account.balance += signed;
    account.rowCount += 1;
    ledger.categoryUse[row.category_app_id] = (ledger.categoryUse[row.category_app_id] ?? 0) + 1;
    if (row.analytics_account_app_id) {
      const byAccount = (ledger.analytics[row.analytics_account_app_id] ??= {});
      byAccount[row.account_app_id] = (byAccount[row.account_app_id] ?? 0) + signed;
    }
  }
  return ledger;
}
