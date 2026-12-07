import "server-only";
import { defineModel } from "@/lib/db";
import { transactionTypes } from "@/lib/domain";
import { nameOf, sheetFormulas } from "@/lib/sheet-formulas";

// The `category` and `category_keyword` tabs (docs/04-DATABASE.md §3). Not split by year.

export const categoryModel = defineModel("category", {
  name: { type: "string", required: true, unique: true },
  type: { type: "string", required: true, enum: transactionTypes },
  in_reports: { type: "boolean", required: true },
  in_wealth: { type: "boolean", required: true },
  // the group it sits under, by name like every link (Q101); two levels only (docs/19-CATEGORIES.md)
  parent: nameOf("category"),
  remarks: { type: "string" },
  active: { type: "boolean", required: true, default: true },
  parent_app_id: sheetFormulas.category.parent_app_id,
} as const);

/** Description words that point to a category (10: 3.2 #3), before any AI fallback. */
export const categoryKeywordModel = defineModel("category_keyword", {
  keyword: { type: "string", required: true },
  category: nameOf("category", true),
  category_app_id: sheetFormulas.category_keyword.category_app_id,
} as const);
