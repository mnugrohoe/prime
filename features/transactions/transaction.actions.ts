"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { newAppId } from "@/lib/id";
import { requireSession } from "@/features/auth";
import { transactionModel } from "./transaction.model";
import { findGroupRows, findTransactionRow } from "./transaction.queries";
import { isLinkedToLog, splitLines, toWrite, transferLegs, type TransactionWrite } from "./transaction.rules";
import {
  splitInputSchema,
  transactionInputSchema,
  transferInputSchema,
  type SplitInput,
  type TransactionInput,
  type TransferInput,
} from "./transaction.schema";

// Write side of transactions (R1.6, R1.7, docs/05-API.md §2). Any member may add, edit or delete any
// transaction (10: 3.2 #12). Rows go to the year spreadsheet of their date; gsheet-orm only writes the
// cells it owns, so formula columns stay untouched (10: 3.2 #16), and each create is its own append,
// so two members saving at once both land (10: 3.2 #17).
// Checking that the account and category exist arrives with their models (R1.3, R1.4).

/** Ids of the rows written. */
export interface Saved {
  appIds: string[];
}

function changed() {
  revalidatePath("/", "layout");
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

export async function createTransaction(input: TransactionInput): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  return createRows([toWrite(parsed.data)], "transactions.create");
}

export async function createTransfer(input: TransferInput): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transferInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  return createRows(transferLegs(parsed.data, newAppId()), "transactions.createTransfer");
}

export async function createSplit(input: SplitInput): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = splitInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  return createRows(splitLines(parsed.data, newAppId()), "transactions.createSplit");
}

/**
 * Changes one row, re-read by app_id first. A transfer or split leg is changed alone, so a
 * two-currency transfer keeps both real amounts (10: 3.2 #6). A new date moves the row to the
 * year spreadsheet of that date.
 */
export async function updateTransaction(
  appId: string,
  input: TransactionInput,
  dateHint?: Date,
): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const row = await findTransactionRow(appId, dateHint);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    if (isLinkedToLog(row)) return fail("LINKED", "Change it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id });
    const model = await transactionModel();
    // keep the group: editing a leg never detaches it from its transfer or split
    await model.updateById(appId, toWrite(parsed.data, row.group_id), row.date);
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
