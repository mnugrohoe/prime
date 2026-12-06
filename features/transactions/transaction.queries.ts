import "server-only";
import { cache } from "react";
import { listCategories } from "@/features/categories";
import { transactionModel } from "./transaction.model";
import { filterParts, fromRead, summarize, type Ledger, type Transaction, type TransactionRead } from "./transaction.rules";
import type { TransactionFilter } from "./transaction.schema";

// Read side of transactions (R1.5). Newest first. Without filters other than dates, gsheet-orm pages
// one year spreadsheet at a time (`findPage`); with text, link, person or amount filters, the date
// range is read once and filtered here, then paged by position.

export interface TransactionPage {
  rows: Transaction[];
  /** Pass back for the next page; null when there is nothing more. */
  cursor: string | null;
}

const PAGE_SIZE = 50;

function hasRowFilters(filter: TransactionFilter): boolean {
  return Boolean(
    filter.categoryAppIds?.length ||
      filter.accountAppIds?.length ||
      filter.person ||
      filter.text ||
      filter.minAmount !== undefined ||
      filter.maxAmount !== undefined,
  );
}

/** Newest first, `date` then `app_id` (UUID v7, so later saves sort later on the same day). */
function newestFirst(a: TransactionRead, b: TransactionRead): number {
  return b.date.getTime() - a.date.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
}

export async function listTransactions(
  filter: TransactionFilter,
  cursor: string | null = null,
  pageSize: number = PAGE_SIZE,
): Promise<TransactionPage> {
  const model = await transactionModel();
  const { dateWhere, matches } = filterParts(filter);
  const where = dateWhere ? { date: dateWhere } : {};

  if (!hasRowFilters(filter)) {
    const page = await model.findPage({ where, pageSize, cursor: cursor ?? undefined });
    return { rows: (page.rows as TransactionRead[]).map(fromRead), cursor: page.cursor };
  }

  const offset = cursor ? Number(cursor) : 0;
  const rows = ((await model.findMany({ where })) as TransactionRead[]).filter(matches).sort(newestFirst);
  const slice = rows.slice(offset, offset + pageSize);
  const next = offset + pageSize;
  return { rows: slice.map(fromRead), cursor: next < rows.length ? String(next) : null };
}

/** One transaction by its app_id. `dateHint` reads only the year spreadsheet that holds that date. */
export async function getTransaction(appId: string, dateHint?: Date): Promise<Transaction | null> {
  const row = await findTransactionRow(appId, dateHint);
  return row ? fromRead(row) : null;
}

/** The raw row. Writes re-read it by app_id before changing anything (10: 3.2 #17). */
export async function findTransactionRow(appId: string, dateHint?: Date): Promise<TransactionRead | null> {
  const model = await transactionModel();
  const row = await model.findById(appId, dateHint);
  return (row as TransactionRead | null) ?? null;
}

/** Every leg of a transfer or split. Legs can sit in different years after an edit, so all are read. */
export async function findGroupRows(groupId: string): Promise<TransactionRead[]> {
  const model = await transactionModel();
  return (await model.findMany({ where: { group_id: groupId } })) as TransactionRead[];
}

/** The newest `count` rows of an already read list, newest first, as the list shows them. */
export function newestOf(rows: TransactionRead[], count: number): Transaction[] {
  return [...rows].sort(newestFirst).slice(0, count).map(fromRead);
}

/** Every row of every year, read once per request: balances, use counts and analytics totals need them all. */
export const allTransactionRows = cache(async (): Promise<TransactionRead[]> => {
  const model = await transactionModel();
  return (await model.findMany()) as TransactionRead[];
});

/** Balances per account, use counts per category and analytics sums, from all rows. */
export const getLedger = cache(async (): Promise<Ledger> => {
  const [rows, categories] = await Promise.all([allTransactionRows(), listCategories()]);
  const types = new Map(categories.map((c) => [c.appId, c.type]));
  return summarize(rows, (id) => types.get(id));
});
