import "server-only";
import { defineModel } from "@/lib/db";
import { sheetFormulas } from "@/lib/sheet-formulas";

// The `analytics_account` tab (docs/04-DATABASE.md §3): an event or project that transactions are
// tagged with (a trip, a renovation), for the analytics report. `total` is a sheet formula only.

export const analyticsAccountModel = defineModel("analytics_account", {
  name: { type: "string", required: true, unique: true },
  budget_idr: { type: "number" },
  total: sheetFormulas.analytics_account.total,
  start_date: { type: "date" },
  end_date: { type: "date" },
  active: { type: "boolean", required: true, default: true },
  remarks: { type: "string" },
} as const);
