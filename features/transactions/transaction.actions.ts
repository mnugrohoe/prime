"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { newAppId } from "@/lib/id";
import { isTransfer, type TransactionType } from "@/lib/domain";
import { listAccounts } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import { requireSession } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { transactionModel } from "./transaction.model";
import { findGroupRows, findTransactionRow, listTransactions, type TransactionPage } from "./transaction.queries";
import {
  isLinkedToLog,
  splitLines,
  toWrite,
  transferLegs,
  type TransactionRead,
  type TransactionWrite,
} from "./transaction.rules";
import {
  splitInputSchema,
  transactionFilterSchema,
  transactionInputSchema,
  transferInputSchema,
  type SplitValues,
  type TransactionFilter,
  type TransactionValues,
  type TransferValues,
} from "./transaction.schema";

// Write side of transactions (R1.6, R1.7, docs/05-API.md §2). Any member may add, edit or delete any
// transaction (10: 3.2 #12). Rows go to the year spreadsheet of their date; gsheet-orm only writes the
// cells it owns, so formula columns stay untouched (10: 3.2 #16), and each create is its own append,
// so two members saving at once both land (10: 3.2 #17).
// Every link is checked before a write: the category and account exist and are active (an edit may
// keep an inactive one the row already had), and the analytics account exists.

/** Ids of the rows written. */
export interface Saved {
  appIds: string[];
}

function changed() {
  revalidatePath("/", "layout");
}

/** Field name of each link, for the error next to the right field. */
type LinkField = "categoryAppId" | "accountAppId" | "analyticsAccountAppId";

const linkFailed = (field: LinkField, reason: string) =>
  fail("VALIDATION", `Bad ${field}`, { fields: { [field]: [reason] } });

/**
 * Null when every row's links are usable. `before` is the row being edited: its own category and
 * account stay allowed even when they were deactivated since.
 * `kind` says which category types fit: a single row never takes a transfer category, and a
 * transfer leg keeps the type it had.
 */
async function linksProblem(
  rows: TransactionWrite[],
  kind: "single" | "transfer" | { keepType: TransactionType },
  before?: TransactionRead,
): Promise<ActionResult<never> | null> {
  const [categories, accounts, analytics] = await Promise.all([
    listCategories(),
    listAccounts(),
    rows.some((row) => row.analytics_account_app_id) ? listAnalyticsAccounts() : Promise.resolve([]),
  ]);
  for (const [index, row] of rows.entries()) {
    const category = categories.find((c) => c.appId === row.category_app_id);
    if (!category || (!category.active && category.appId !== before?.category_app_id))
      return linkFailed("categoryAppId", "missing");
    if (kind === "single" && isTransfer(category.type)) return linkFailed("categoryAppId", "transfer");
    if (kind === "transfer" && category.type !== (index === 0 ? "TRANSFER_OUT" : "TRANSFER_IN"))
      return linkFailed("categoryAppId", "notTransfer");
    if (typeof kind === "object" && isTransfer(kind.keepType) && category.type !== kind.keepType)
      return linkFailed("categoryAppId", "keepType");
    if (typeof kind === "object" && !isTransfer(kind.keepType) && isTransfer(category.type))
      return linkFailed("categoryAppId", "transfer");
    const account = accounts.find((a) => a.appId === row.account_app_id);
    if (!account || (!account.active && account.appId !== before?.account_app_id))
      return linkFailed("accountAppId", "missing");
    if (row.analytics_account_app_id && !analytics.some((a) => a.appId === row.analytics_account_app_id))
      return linkFailed("analyticsAccountAppId", "missing");
  }
  // one currency: the same amount leaves and arrives (docs/02-DESIGN.md §3.7)
  if (kind === "transfer") {
    const currencyOf = (id: string) => accounts.find((a) => a.appId === id)?.currency;
    if (currencyOf(rows[0].account_app_id) === currencyOf(rows[1].account_app_id) && rows[0].amount !== rows[1].amount)
      return fail("VALIDATION", "Same currency, two amounts", { fields: { amountIn: ["same"] } });
  }
  return null;
}

async function createRows(rows: TransactionWrite[], context: string): Promise<ActionResult<Saved>> {
  try {
    const model = await transactionModel();
    const created = await model.createMany(rows);
    changed();
    return ok({ appIds: created.map((row) => row.id) });
  } catch (error) {
    return storageFailed(context, error);
  }
}

/** linksProblem, with a Sheets failure turned into a STORAGE result. */
async function safeLinksProblem(
  rows: TransactionWrite[],
  kind: "single" | "transfer",
): Promise<ActionResult<never> | null> {
  try {
    return await linksProblem(rows, kind);
  } catch (error) {
    return storageFailed("transactions.links", error);
  }
}

export async function createTransaction(input: TransactionValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const rows = [toWrite(parsed.data)];
  return (await safeLinksProblem(rows, "single")) ?? createRows(rows, "transactions.create");
}

export async function createTransfer(input: TransferValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transferInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const legs = transferLegs(parsed.data, newAppId());
  return (await safeLinksProblem(legs, "transfer")) ?? createRows(legs, "transactions.createTransfer");
}

export async function createSplit(input: SplitValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = splitInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const lines = splitLines(parsed.data, newAppId());
  return (await safeLinksProblem(lines, "single")) ?? createRows(lines, "transactions.createSplit");
}

/**
 * Changes one row, re-read by app_id first. A transfer or split leg is changed alone, so a
 * two-currency transfer keeps both real amounts (10: 3.2 #6). A new date moves the row to the
 * year spreadsheet of that date.
 */
export async function updateTransaction(
  appId: string,
  input: TransactionValues,
  dateHint?: Date,
): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const row = await findTransactionRow(appId, dateHint);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    if (isLinkedToLog(row)) return fail("LINKED", "Change it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id });
    const write = toWrite(parsed.data, row.group_id);
    const categories = await listCategories();
    const keepType = categories.find((c) => c.appId === row.category_app_id)?.type ?? "EXPENSE";
    const problem = await linksProblem([write], { keepType }, row);
    if (problem) return problem;
    const model = await transactionModel();
    // keep the group: editing a leg never detaches it from its transfer or split
    await model.updateById(appId, write, row.date);
    changed();
    return ok({ appIds: [appId] });
  } catch (error) {
    return storageFailed("transactions.update", error);
  }
}

/**
 * Hard delete after the screen's confirmation (10: 3.2 #12). A transfer or split goes as a whole,
 * so no half transfer is left behind. Rows made by a fuel or maintenance log are deleted there.
 */
export async function deleteTransaction(appId: string, dateHint?: Date): Promise<ActionResult<Saved>> {
  await requireSession();
  try {
    const row = await findTransactionRow(appId, dateHint);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    if (isLinkedToLog(row)) return fail("LINKED", "Delete it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id });
    const rows = row.group_id ? await findGroupRows(row.group_id) : [row];
    if (rows.some(isLinkedToLog)) return fail("LINKED", "A leg belongs to a log");
    const model = await transactionModel();
    for (const leg of rows) await model.deleteById(leg.id, leg.date);
    changed();
    return ok({ appIds: rows.map((leg) => leg.id) });
  } catch (error) {
    return storageFailed("transactions.delete", error);
  }
}

/** What a bulk delete did: rows deleted, and selections left alone because a log made them or they were gone. */
export interface BulkDeleted extends Saved {
  skipped: number;
}

/**
 * Deletes the rows picked in the list (each one a plain row or a whole transfer or split), after the
 * screen's confirmation. A row made by a fuel or maintenance log, or already gone, is skipped and
 * counted instead of failing the rest.
 */
export async function deleteTransactions(items: { appId: string; date: Date }[]): Promise<ActionResult<BulkDeleted>> {
  await requireSession();
  if (!Array.isArray(items) || items.length === 0 || items.length > 200) return fail("VALIDATION", "Pick 1 to 200 rows");
  try {
    const model = await transactionModel();
    const done = new Set<string>();
    let skipped = 0;
    for (const item of items) {
      if (done.has(item.appId)) continue;
      const row = await findTransactionRow(item.appId, item.date);
      const rows = row ? (row.group_id ? await findGroupRows(row.group_id) : [row]) : [];
      if (rows.length === 0 || rows.some(isLinkedToLog)) {
        skipped++;
        continue;
      }
      for (const leg of rows) {
        await model.deleteById(leg.id, leg.date);
        done.add(leg.id);
      }
    }
    if (done.size > 0) changed();
    return ok({ appIds: [...done], skipped });
  } catch (error) {
    return storageFailed("transactions.deleteMany", error);
  }
}

/** The next page of the list, for the client's "Load more" and filter changes (R1.5). */
export async function fetchTransactions(
  filter: TransactionFilter,
  cursor: string | null,
): Promise<ActionResult<TransactionPage>> {
  await requireSession();
  const parsed = transactionFilterSchema.safeParse(filter);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    return ok(await listTransactions(parsed.data, cursor));
  } catch (error) {
    return storageFailed("transactions.list", error);
  }
}
