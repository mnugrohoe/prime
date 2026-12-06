import "server-only";
import { defineModel } from "@/lib/db";
import { currencies, persons } from "@/lib/domain";
import { sheetFormulas } from "@/lib/sheet-formulas";
import { accountTypes } from "./account.rules";

// The `account` tab (docs/04-DATABASE.md §3). `balance`, `balance_idr` and `remaining` are sheet
// formulas for people reading the sheet; the app computes balances from the rows (Q44 b).

export const accountModel = defineModel("account", {
  name: { type: "string", required: true, unique: true },
  curr: { type: "string", required: true, enum: currencies },
  type: { type: "string", required: true, enum: accountTypes },
  person: { type: "string", enum: persons },
  balance: sheetFormulas.account.balance,
  balance_idr: sheetFormulas.account.balance_idr,
  credit_limit: { type: "number" },
  statement_day: { type: "number" },
  due_day: { type: "number" },
  target: { type: "number" },
  remaining: sheetFormulas.account.remaining,
  logo: { type: "string" },
  /** The owner's card color, `#rrggbb`; tuned per theme before use (lib/card-color.ts). */
  color: { type: "string" },
  remarks: { type: "string" },
  active: { type: "boolean", required: true, default: true },
} as const);
