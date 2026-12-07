import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { budgetModel } from "./budget.model";

// Read side of the budgets (R4): a monthly amount in IDR per category, from a start date to an optional
// end date. Home reads them beside this month's spending; the R4 screens will too.

export interface Budget {
  appId: string;
  categoryAppId: string;
  amountIdr: number;
  startDate: Date;
  endDate: Date | null;
}

// an arrow: the cached function below is only defined once the module has run
export const listBudgets = cache(() => readBudgets());

async function readBudgets(): Promise<Budget[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("budgets.list", async () => {
    const rows = await (await budgetModel()).findMany();
    return rows.map((row) => ({
      appId: row.id,
      categoryAppId: row.category_app_id ?? "",
      amountIdr: row.amount_idr,
      startDate: row.start_date,
      endDate: row.end_date ?? null,
    }));
  });
}
