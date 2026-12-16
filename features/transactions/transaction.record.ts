import "server-only";
import { sheetsChanged } from "@/lib/sheets-cache";
import { historyChanged } from "@/features/accounts";
import { transactionModel } from "./transaction.model";
import { toSheetWrites } from "./transaction.sheet";
import { findTransactionRow } from "./transaction.queries";
import { toWrite } from "./transaction.rules";
import { transactionInputSchema, type TransactionValues } from "./transaction.schema";

// Rows the app writes by itself, not from the entry form: the payments of auto-pay bills
// (features/recurring/recurring.autopay.ts) and what a new installment records (features/debts).
// Not a server action, so no browser can call it; the caller checks the links. Through the model, like
// every write (docs/06-AGENTS.md §3), so the spreadsheets get the rows too.

/** Writes the rows in one go and returns their ids. Throws when one is not a valid row or the write fails. */
export async function recordTransactions(inputs: TransactionValues[]): Promise<string[]> {
  if (inputs.length === 0) return [];
  const rows = inputs.map((input) => toWrite(transactionInputSchema.parse(input)));
  const created = await (await transactionModel()).createMany(await toSheetWrites(rows));
  sheetsChanged();
  historyChanged();
  return created.map((row) => row.id);
}

/** The fuel or maintenance log an expense belongs to (Q63). */
export interface LogSource {
  type: "FUEL_LOG" | "MAINTENANCE_LOG";
  appId: string;
}

/** The expense of a log, only when it is the log's: a row another log or a person made is never touched. */
async function expenseOf(appId: string, source: LogSource) {
  const row = await findTransactionRow(appId);
  return row && row.source_type === source.type && row.source_app_id === source.appId ? row : null;
}

/**
 * Adds or changes the one expense of a log and returns its id. `appId`: the expense the log holds, or
 * null; one that is gone (deleted in the spreadsheet) is added again. Links the log does not set stay.
 */
export async function saveLogExpense(appId: string | null, input: TransactionValues, source: LogSource): Promise<string> {
  const write = toWrite(transactionInputSchema.parse(input));
  const row = appId ? await expenseOf(appId, source) : null;
  const model = await transactionModel();
  if (row) {
    const [sheetWrite] = await toSheetWrites([
      { ...write, recurring_app_id: row.recurring_app_id, debt_app_id: row.debt_app_id, analytics_account_app_id: row.analytics_account_app_id, group_id: row.group_id },
    ]);
    await model.updateById(row.id, sheetWrite!, row.date);
  } else {
    const [sheetWrite] = await toSheetWrites([write]);
    const [created] = await model.createMany([{ ...sheetWrite!, source_type: source.type, source_app_id: source.appId }]);
    appId = created!.id;
  }
  sheetsChanged();
  historyChanged();
  return appId!;
}

/** Removes the expense of a log, if it is still there and still the log's. */
export async function deleteLogExpense(appId: string, source: LogSource): Promise<void> {
  const row = await expenseOf(appId, source);
  if (!row) return;
  await (await transactionModel()).deleteById(row.id);
  sheetsChanged();
  historyChanged();
}
