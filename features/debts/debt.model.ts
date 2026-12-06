import "server-only";
import { defineModel } from "@/lib/db";
import { nameOf, sheetFormulas } from "@/lib/sheet-formulas";

// The `debt` tab (docs/04-DATABASE.md §3): money borrowed or lent. Defined ahead of its screens so the
// sheet scripts arrange it and the midnight job backs it up. `account` is a name picked from a dropdown,
// with `account_app_id` as a formula at the end (Q101).

const f = sheetFormulas.debt;

export const debtTypes = ["BORROWED", "LENT"] as const;

export const debtModel = defineModel("debt", {
  date: { type: "date", required: true },
  type: { type: "string", required: true, enum: debtTypes },
  name: { type: "string", required: true, unique: true },
  description: { type: "string" },
  amount: { type: "number", required: true },
  account: nameOf("account"),
  payment: f.payment,
  remaining: f.remaining,
  active: f.active,
  remarks: { type: "string" },
  initial_transaction_readable_id: f.initial_transaction_readable_id,
  initial_transaction_app_id: { type: "string" },
  account_app_id: f.account_app_id,
} as const);
