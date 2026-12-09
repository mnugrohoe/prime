import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { recurringModel } from "./recurring.model";
import type { RecurringType } from "./recurring.rules";

// Read side of the recurring bills (R2). Home reads them for the bills due soon; the R2 screens will too.

export interface Recurring {
  appId: string;
  name: string;
  amount: number;
  isVariable: boolean;
  categoryAppId: string;
  accountAppId: string;
  type: RecurringType;
  interval: number;
  schedule: string | null;
  startDate: Date;
  endDate: Date | null;
  remindSchedule: string | null;
  debtAppId: string | null;
  remarks: string | null;
  /** Paid by itself (a card charge): the midnight job records each payment on its due day. */
  autoPay: boolean;
  active: boolean;
}

// an arrow: the cached function below is only defined once the module has run
export const listRecurring = cache(() => readRecurring());

async function readRecurring(): Promise<Recurring[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("recurring.list", async () => {
    const rows = await (await recurringModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
    return rows.map((row) => ({
      appId: row.id,
      name: row.name,
      amount: row.amount,
      isVariable: row.is_variable,
      categoryAppId: row.category_app_id ?? "",
      accountAppId: row.account_app_id ?? "",
      type: row.recurring_type,
      interval: row.recurring_interval ?? 1,
      schedule: row.recurring_schedule ?? null,
      startDate: row.start_date,
      endDate: row.end_date ?? null,
      remindSchedule: row.remind_schedule ?? null,
      debtAppId: row.debt_app_id ?? null,
      remarks: row.remarks ?? null,
      autoPay: row.auto_pay ?? false,
      // a formula column (end date empty or today or later); empty until the sheet has worked it out
      active: row.active ?? (row.end_date == null || row.end_date >= new Date()),
    }));
  });
}
