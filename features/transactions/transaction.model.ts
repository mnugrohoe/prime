import "server-only";
import { defineShardedModel } from "@/lib/db";
import { persons } from "@/lib/domain";
import { nameOf, sheetFormulas } from "@/lib/sheet-formulas";

// The `transaction` tab (docs/04-DATABASE.md §3), split by year over the year spreadsheets (Q89).
// The order is the column order (`pnpm sheets:setup` arranges it): what people read and pick first,
// links by id after, `updated_at` and `app_id` last (lib/db.ts). Links are names picked from a
// dropdown; the `*_app_id` columns are formulas that look the ids up (Q101), and the app reads them.
// The other formula columns (readable_id, type, curr, amount_idr) are visual aids (Q44 b).

export const sourceTypes = ["FUEL_LOG", "MAINTENANCE_LOG"] as const;
export type SourceType = (typeof sourceTypes)[number];

const f = sheetFormulas.transaction;

const schema = {
  date: { type: "date", required: true },
  person: { type: "string", required: true, enum: persons },
  category: nameOf("category", true),
  type: f.type,
  description: { type: "string" },
  curr: f.curr,
  amount: { type: "number", required: true },
  amount_idr: f.amount_idr,
  account: nameOf("account", true),
  recurring: nameOf("recurring"),
  debt: nameOf("debt"),
  analytics_account: nameOf("analytics_account"),
  readable_id: f.readable_id,
  group_id: { type: "string" },
  source_type: { type: "string", enum: sourceTypes },
  source_app_id: { type: "string" },
  category_app_id: f.category_app_id,
  account_app_id: f.account_app_id,
  recurring_app_id: f.recurring_app_id,
  debt_app_id: f.debt_app_id,
  analytics_account_app_id: f.analytics_account_app_id,
} as const;

export const transactionModel = defineShardedModel("transaction", schema, "date");

export type TransactionModel = Awaited<ReturnType<typeof transactionModel>>;
