import "server-only";
import { defineModel } from "@/lib/db";
import { sheetFormulas } from "@/lib/sheet-formulas";

// The `maintenance_rule` and `maintenance_log` tabs (docs/04-DATABASE.md §3, R3): what an asset needs
// and how often, and each service done. A log with a cost holds the expense it created (Q63).

export const maintenanceRuleModel = defineModel("maintenance_rule", {
  name: { type: "string", required: true },
  interval_months: { type: "number" },
  interval_km: { type: "number" },
  estimated_cost_idr: { type: "number" },
  remind_schedule: { type: "string" },
  notes: { type: "string" },
  active: { type: "boolean", required: true, default: true },
  asset_app_id: { type: "string", required: true },
  vendor_app_id: { type: "string" },
} as const);

export const maintenanceLogModel = defineModel("maintenance_log", {
  date: { type: "date", required: true },
  odometer_km: { type: "number" },
  cost_idr: { type: "number" },
  notes: { type: "string" },
  transaction_readable_id: sheetFormulas.maintenance_log.transaction_readable_id,
  asset_app_id: { type: "string", required: true },
  rule_app_id: { type: "string" },
  vendor_app_id: { type: "string" },
  account_app_id: { type: "string" },
  transaction_app_id: { type: "string" },
} as const);
