import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { debtModel } from "./debt.model";
import type { DebtType } from "./debt.rules";

// Read side of the debts. `paid`, `remaining` and `active` are worked out by the spreadsheet's formulas
// from the payments, so they are null until the sync has brought them in.

export interface Debt {
  appId: string;
  date: Date;
  type: DebtType;
  name: string;
  description: string | null;
  amount: number;
  accountAppId: string | null;
  paid: number | null;
  remaining: number | null;
  active: boolean | null;
  remarks: string | null;
  initialTransactionAppId: string | null;
}

// an arrow: the cached function below is only defined once the module has run
export const listDebts = cache(() => readDebts());

async function readDebts(): Promise<Debt[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("debts.list", async () => {
    const rows = await (await debtModel()).findMany({ orderBy: { field: "date", dir: "desc" } });
    return rows.map((row) => ({
      appId: row.id,
      date: row.date,
      type: row.type,
      name: row.name,
      description: row.description ?? null,
      amount: row.amount,
      accountAppId: row.account_app_id ?? null,
      paid: row.payment ?? null,
      remaining: row.remaining ?? null,
      active: row.active ?? null,
      remarks: row.remarks ?? null,
      initialTransactionAppId: row.initial_transaction_app_id ?? null,
    }));
  });
}
