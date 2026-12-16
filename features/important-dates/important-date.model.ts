import "server-only";
import { defineModel } from "@/lib/db";
import { dateKinds, repeats } from "./important-date.rules";

// The `important_date` tab (docs/04-DATABASE.md §3, Q87). Written by vehicle presets (R3.7); its screen is R4.1.

export const importantDateModel = defineModel("important_date", {
  title: { type: "string", required: true },
  kind: { type: "string", required: true, enum: dateKinds },
  date: { type: "date", required: true },
  repeat: { type: "string", required: true, enum: repeats, default: "NONE" },
  repeat_every_years: { type: "number", default: 1 },
  remind_schedule: { type: "string" },
  user_ids: { type: "string" },
  notes: { type: "string" },
  active: { type: "boolean", required: true, default: true },
  asset_app_id: { type: "string" },
  analytics_account_app_id: { type: "string" },
} as const);
