import "server-only";
import { cache } from "react";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { maintenanceLogModel, maintenanceRuleModel } from "./maintenance.model";

export interface MaintenanceRule {
  appId: string;
  assetAppId: string;
  name: string;
  intervalMonths: number | null;
  intervalKm: number | null;
  estimatedCostIdr: number | null;
  vendorAppId: string | null;
  notes: string;
  active: boolean;
}

export interface MaintenanceLog {
  appId: string;
  assetAppId: string;
  ruleAppId: string | null;
  date: Date;
  odometerKm: number | null;
  costIdr: number | null;
  vendorAppId: string | null;
  accountAppId: string | null;
  transactionAppId: string | null;
  notes: string;
}

// arrows: the cached functions below are only defined once the module has run
export const listMaintenanceRules = cache(() => readRules());
export const listMaintenanceLogs = cache(() => readLogs());

async function readRules(): Promise<MaintenanceRule[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("maintenance.rules", async () => {
    const rows = await (await maintenanceRuleModel()).findMany({ orderBy: { field: "name", dir: "asc" } });
    return rows.map((row) => ({
      appId: row.id,
      assetAppId: row.asset_app_id,
      name: row.name,
      intervalMonths: row.interval_months ?? null,
      intervalKm: row.interval_km ?? null,
      estimatedCostIdr: row.estimated_cost_idr ?? null,
      vendorAppId: row.vendor_app_id ?? null,
      notes: row.notes ?? "",
      active: row.active,
    }));
  });
}

/** Newest first. */
async function readLogs(): Promise<MaintenanceLog[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("maintenance.logs", async () => {
    const rows = await (await maintenanceLogModel()).findMany({ orderBy: { field: "date", dir: "desc" } });
    return rows.map((row) => ({
      appId: row.id,
      assetAppId: row.asset_app_id,
      ruleAppId: row.rule_app_id ?? null,
      date: row.date,
      odometerKm: row.odometer_km ?? null,
      costIdr: row.cost_idr ?? null,
      vendorAppId: row.vendor_app_id ?? null,
      accountAppId: row.account_app_id ?? null,
      transactionAppId: row.transaction_app_id ?? null,
      notes: row.notes ?? "",
    }));
  });
}
