import "server-only";
import { defineShardedModel } from "@/lib/db";
import { persons } from "@/lib/domain";
import { sheetFormulas } from "@/lib/sheet-formulas";

// The `transaction` tab (docs/04-DATABASE.md §3), split by year over the year spreadsheets (Q89).
// Formula columns (readable_id, names, type, curr, amount_idr) are visual aids written by gsheet-orm;
// the app never reads them for its own results (Q44 b). `app_id` and `updated_at` come from lib/db.ts.

export const sourceTypes = ["FUEL_LOG", "MAINTENANCE_LOG"] as const;
export type SourceType = (typeof sourceTypes)[number];

const schema = {
  date: { type: "date", required: true },
  person: { type: "string", required: true, enum: persons },
  category_app_id: { type: "string", required: true },
  description: { type: "string" },
  amount: { type: "number", required: true },
  account_app_id: { type: "string", required: true },
  recurring_app_id: { type: "string" },
  debt_app_id: { type: "string" },
  analytics_account_app_id: { type: "string" },
  group_id: { type: "string" },
  source_type: { type: "string", enum: sourceTypes },
  source_app_id: { type: "string" },
  ...sheetFormulas.transaction,
} as const;

export const transactionModel = defineShardedModel("transaction", schema, "date");

export type TransactionModel = Awaited<ReturnType<typeof transactionModel>>;
