import "server-only";
import { sheetsChanged } from "@/lib/sheets-cache";
import { historyChanged } from "@/features/accounts";
import { transactionModel } from "./transaction.model";
import { toSheetWrites } from "./transaction.sheet";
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
