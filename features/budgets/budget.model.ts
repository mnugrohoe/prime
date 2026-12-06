import "server-only";
import { defineModel } from "@/lib/db";
import { nameOf, sheetFormulas } from "@/lib/sheet-formulas";

// The `budget` tab (docs/04-DATABASE.md §3, R4): a monthly amount per category for a date range.
// Defined ahead of its screens so the sheet scripts arrange it and the midnight job backs it up.

export const budgetModel = defineModel("budget", {
  category: nameOf("category", true),
  amount_idr: { type: "number", required: true },
  start_date: { type: "date", required: true },
  end_date: { type: "date" },
  category_app_id: sheetFormulas.budget.category_app_id,
} as const);
