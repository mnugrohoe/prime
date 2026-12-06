import "server-only";
import { cache } from "react";
import { analyticsAccountModel } from "./analytics-account.model";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import type { AnalyticsAccount } from "./analytics-account.rules";

// an arrow: the cached function below is only defined once the module has run
export const listAnalyticsAccounts = cache(() => readAnalyticsAccounts());

async function readAnalyticsAccounts(): Promise<AnalyticsAccount[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("analyticsAccounts.list", async () => {
  const rows = await (await analyticsAccountModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
  return rows.map((row) => ({
    appId: row.id,
    name: row.name,
    budgetIdr: row.budget_idr ?? null,
    startDate: row.start_date ?? null,
    endDate: row.end_date ?? null,
    active: row.active,
    remarks: row.remarks ?? "",
  }));
  });
}
