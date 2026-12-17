import "server-only";
import { after } from "next/server";
import { sheetsChanged } from "@/lib/sheets-cache";
import { historyChanged } from "@/features/accounts";
import { pushInstant } from "./instant-push";
import { transactionModel } from "./transaction.model";
import { toSheetWrites } from "./transaction.sheet";
import type { TransactionWrite } from "./transaction.rules";

// The one way new transaction rows are written (audit A1, 2026-12-17). The entry form, the file import, auto-pay
// bills, installments and the fuel and maintenance logs all add rows here, so each gets the same after-save
// effects: the spreadsheet cache and the accounts' history are cleared, and when a member saved by hand the other
// members hear of it (R2.8). Not a server action: callers check the session and the links first.

/** What every write of transaction rows is followed by. `by`: the member who saved by hand, to tell the others. */
export function afterWrite(by?: string): void {
  sheetsChanged();
  // the accounts charts' older days follow the edit once the response is sent
  historyChanged();
  if (!by) return;
  try {
    after(() => pushInstant(by));
  } catch {
    // outside a request there is no one to tell
  }
}

/** Adds the rows in one write and returns their ids. `extra` sets fields every row shares (a log's source). */
export async function addRows(rows: TransactionWrite[], options: { by?: string; extra?: Record<string, unknown> } = {}): Promise<string[]> {
  if (rows.length === 0) return [];
  const writes = await toSheetWrites(rows);
  const created = await (await transactionModel()).createMany(options.extra ? writes.map((w) => ({ ...w, ...options.extra })) : writes);
  afterWrite(options.by);
  return created.map((row) => row.id);
}
