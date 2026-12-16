import "server-only";
import { defineModel } from "@/lib/db";
import { sheetFormulas } from "@/lib/sheet-formulas";

// The `fuel_type` and `fuel_log` tabs (docs/04-DATABASE.md §3, R3). A log holds the expense it created (Q55).

export const fuelTypeModel = defineModel("fuel_type", {
  name: { type: "string", required: true },
  price_per_liter: { type: "number", required: true },
} as const);

export const fuelLogModel = defineModel("fuel_log", {
  date: { type: "date", required: true },
  time: { type: "string" },
  odometer_km: { type: "number", required: true },
  price_per_liter: { type: "number", required: true },
  total_cost: { type: "number", required: true },
  liters: { type: "number", required: true },
  is_full_tank: { type: "boolean", required: true, default: true },
  gas_station: { type: "string" },
  transaction_readable_id: sheetFormulas.fuel_log.transaction_readable_id,
  asset_app_id: { type: "string", required: true },
  fuel_type_app_id: { type: "string", required: true },
  account_app_id: { type: "string", required: true },
  transaction_app_id: { type: "string" },
} as const);
