import "server-only";
import { cache } from "react";
import { listCategories, withChildren } from "@/features/categories";
import { transactionModel } from "./transaction.model";
import { listAccounts } from "@/features/accounts";
import { getRates } from "@/features/exchange-rates";
import { filterParts, flowSummary, fromRead, summarize, type FlowSummary, type Ledger, type Transaction, type TransactionRead } from "./transaction.rules";
import type { TransactionFilter } from "./transaction.schema";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { HOUSEHOLD_TIME_ZONE, todayIn, toIsoDay } from "@/lib/dates";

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
      filter.persons?.length ||
      filter.notCategoryAppIds?.length ||
      filter.notAccountAppIds?.length ||
      filter.notPersons?.length ||
      filter.text ||
      filter.minAmount !== undefined ||
      filter.maxAmount !== undefined,
  );
}

/** A group in a category filter stands for itself and its children (docs/19-CATEGORIES.md). */
async function expandGroups(filter: TransactionFilter): Promise<TransactionFilter> {
  if (!filter.categoryAppIds?.length && !filter.notCategoryAppIds?.length) return filter;
  const categories = await listCategories();
  return {
    ...filter,
    ...(filter.categoryAppIds?.length ? { categoryAppIds: withChildren(filter.categoryAppIds, categories) } : {}),
    ...(filter.notCategoryAppIds?.length ? { notCategoryAppIds: withChildren(filter.notCategoryAppIds, categories) } : {}),
  };
}

/** Newest first, `date` then `app_id` (UUID v7, so later saves sort later on the same day). */
function newestFirst(a: TransactionRead, b: TransactionRead): number {
  return b.date.getTime() - a.date.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
}

/** One page of the list, cached per filter, cursor and size (lib/sheets-cache.ts). */
export async function listTransactions(
  filter: TransactionFilter,
  cursor: string | null = null,
  pageSize: number = PAGE_SIZE,
): Promise<TransactionPage> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("transactions.list", () => readPage(filter, cursor, pageSize));
}

async function readPage(asked: TransactionFilter, cursor: string | null, pageSize: number): Promise<TransactionPage> {
  const model = await transactionModel();
  const filter = await expandGroups(asked);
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

/**
 * The rows entered or changed last, newest first: Home's latest entries (owner, 2026-12-08), by
 * `updated_at`, not by the date of the transaction, so a back-dated entry still shows at the top.
 */
export async function listLatestEntries(limit: number): Promise<Transaction[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("transactions.latest", async () => {
    const model = await transactionModel();
    const rows = (await model.findMany({ orderBy: [{ field: "updated_at", dir: "desc" }], limit })) as TransactionRead[];
    return rows.map(fromRead);
  });
}

/** Money in and out of every row the filter matches, by month and by day, in IDR (the Graph and Calendar modes). */
export async function summarizeTransactions(filter: TransactionFilter): Promise<FlowSummary> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("transactions.summary", async () => {
    const model = await transactionModel();
    const expanded = await expandGroups(filter);
    const { dateWhere, matches } = filterParts(expanded);
    const [rows, categories, accounts, rates] = await Promise.all([
      model.findMany({ where: dateWhere ? { date: dateWhere } : {} }) as Promise<TransactionRead[]>,
      listCategories(),
      listAccounts(),
      getRates(),
    ]);
    const typeOf = new Map(categories.map((c) => [c.appId, c.type]));
    const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
    return flowSummary(
      rows.filter(matches),
      (id) => typeOf.get(id),
      (accountAppId, amount) => {
        const currency = currencyOf.get(accountAppId) ?? "IDR";
        return currency === "IDR" ? amount : amount * (rates[currency] ?? 0);
      },
    );
  });
}

/** One row as the Reports page reads it (R4.4): no description or links, so the cached month range stays small. */
export interface ReportRow {
  day: string;
  accountAppId: string;
  categoryAppId: string;
  analyticsAccountAppId: string | null;
  person: Transaction["person"];
  amount: number;
}

/** Every row from `from` to `to` (both days included), for the Reports page. Cached. */
export async function reportRows(from: Date, to: Date): Promise<ReportRow[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("transactions.report", async () => {
    const model = await transactionModel();
    const { dateWhere } = filterParts({ from, to });
    const rows = (await model.findMany({ where: dateWhere ? { date: dateWhere } : {} })) as TransactionRead[];
    return rows.map((row) => ({
      day: row.date.toISOString().slice(0, 10),
      accountAppId: row.account_app_id,
      categoryAppId: row.category_app_id,
      analyticsAccountAppId: row.analytics_account_app_id ?? null,
      person: row.person,
      amount: row.amount,
    }));
  });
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

/** The rows with these ids, in one read (was one read per row). */
export async function findTransactionRows(appIds: string[]): Promise<TransactionRead[]> {
  if (appIds.length === 0) return [];
  const model = await transactionModel();
  return (await model.findMany({ where: { id: { in: appIds } } })) as TransactionRead[];
}

/** Every leg of the given transfers and splits, in one read. */
export async function findRowsOfGroups(groupIds: string[]): Promise<TransactionRead[]> {
  if (groupIds.length === 0) return [];
  const model = await transactionModel();
  return (await model.findMany({ where: { group_id: { in: groupIds } } })) as TransactionRead[];
}

/** Every leg of a transfer or split. Legs can sit in different years after an edit, so all are read. */
export async function findGroupRows(groupId: string): Promise<TransactionRead[]> {
  const model = await transactionModel();
  return (await model.findMany({ where: { group_id: groupId } })) as TransactionRead[];
}

/** Every row of every year, read once per request and never cached across requests (it grows with the years). */
export const allTransactionRows = cache(async (): Promise<TransactionRead[]> => {
  const model = await transactionModel();
  return (await model.findMany()) as TransactionRead[];
});

/** Balances per account, use counts per category, analytics sums, month totals and flows, from all rows. Cached. */
// an arrow: the cached function below is only defined once the module has run
// As of today in the household's time zone: the cache entry changes with the day, so a row dated later
// joins the balances on its day (docs/23-REDESIGN.md §2.1).
export const getLedger = cache(() => readLedger(toIsoDay(todayIn(HOUSEHOLD_TIME_ZONE))));

async function readLedger(asOf: string): Promise<Ledger> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("transactions.ledger", async () => {
    const [rows, categories] = await Promise.all([allTransactionRows(), listCategories()]);
    const byId = new Map(categories.map((c) => [c.appId, c]));
    return summarize(
      rows,
      (id) => byId.get(id)?.type,
      (id) => byId.get(id)?.inWealth,
      (id) => byId.get(id)?.inReports,
      asOf,
    );
  });
}
