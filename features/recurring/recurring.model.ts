import "server-only";
import { defineModel } from "@/lib/db";
import { nameOf, sheetFormulas } from "@/lib/sheet-formulas";
import { recurringTypes } from "./recurring.rules";

// The `recurring` tab (docs/04-DATABASE.md §3): bills and other payments that come back. Defined ahead of
// the R2 screens so the sheet scripts arrange it and the midnight job backs it up. Links are names
// picked from a dropdown, with the ids as formulas at the end (Q101).

const f = sheetFormulas.recurring;

export const recurringModel = defineModel("recurring", {
  name: { type: "string", required: true, unique: true },
  amount: { type: "number", required: true },
  is_variable: { type: "boolean", required: true, default: false },
  category: nameOf("category", true),
  account: nameOf("account", true),
  recurring_type: { type: "string", required: true, enum: recurringTypes },
  recurring_interval: { type: "number" },
  recurring_schedule: { type: "string" },
  start_date: { type: "date", required: true },
  end_date: { type: "date" },
  remind_schedule: { type: "string" },
  debt: nameOf("debt"),
  remarks: { type: "string" },
  // paid by itself on its due day: the midnight job records the payment (owner 2026-12-09, migration 0003)
  auto_pay: { type: "boolean", default: false },
  active: f.active,
  category_app_id: f.category_app_id,
  account_app_id: f.account_app_id,
  debt_app_id: f.debt_app_id,
} as const);
