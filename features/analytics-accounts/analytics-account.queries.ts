import "server-only";
import { cache } from "react";
import { analyticsAccountModel } from "./analytics-account.model";
import type { AnalyticsAccount } from "./analytics-account.rules";

export const listAnalyticsAccounts = cache(async (): Promise<AnalyticsAccount[]> => {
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
