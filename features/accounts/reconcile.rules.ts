import { signOf, type Currency, type TransactionType } from "@/lib/domain";
import { roundMoney } from "@/lib/money";

// Reconcile (R1.8, 10: 3.2 #10, docs/02-DESIGN.md §3.8). Pure. For one account and a date range: the
// balance before the range, what came in and went out in it, and the balance at its end, which is
// compared with the real balance. The difference becomes one Adjustment In or Adjustment Out row on the
// range's last day (Q32: adjustments are normal rows, Q48: they count in reports).

export interface RangeSums {
  /** Balance at the end of the day before `from`. */
  before: number;
  /** Sums inside the range, both positive. */
  moneyIn: number;
  moneyOut: number;
  /** Balance at the end of `to`. */
  after: number;
  /** Rows of the account inside the range. */
  count: number;
}

export interface SumRow {
  date: Date;
  account_app_id: string;
  category_app_id: string;
  amount: number;
}

/** `from` and `to` are calendar dates, both included. An unknown category counts as an expense, like the sheet. */
export function rangeSums(
  rows: SumRow[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
  accountAppId: string,
  from: Date,
  to: Date,
  currency: Currency,
): RangeSums {
  let before = 0;
  let moneyIn = 0;
  let moneyOut = 0;
  let count = 0;
  for (const row of rows) {
    if (row.account_app_id !== accountAppId || row.date > to) continue;
    const type = typeOf(row.category_app_id);
    const signed = (type ? signOf(type) : -1) * row.amount;
    if (row.date < from) {
      before += signed;
      continue;
    }
    count++;
    if (signed >= 0) moneyIn += signed;
    else moneyOut -= signed;
  }
  const r = (n: number) => roundMoney(n, currency);
  return { before: r(before), moneyIn: r(moneyIn), moneyOut: r(moneyOut), after: r(before + moneyIn - moneyOut), count };
}

/** The adjustment that makes the balance equal the real one, or null when they already match. */
export function adjustmentFor(
  after: number,
  real: number,
  currency: Currency,
): { category: "Adjustment In" | "Adjustment Out"; amount: number; difference: number } | null {
  const difference = roundMoney(real - after, currency);
  if (difference === 0) return null;
  return { category: difference > 0 ? "Adjustment In" : "Adjustment Out", amount: Math.abs(difference), difference };
}
