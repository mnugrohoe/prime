import { describe, expect, it } from "vitest";
import { calendarDate as d } from "@/lib/dates";
import type { TransactionType } from "@/lib/domain";
import { adjustmentFor, rangeSums } from "./reconcile.rules";

const types: Record<string, TransactionType> = { open: "INCOME", salary: "INCOME", food: "EXPENSE", out: "TRANSFER_OUT", in: "TRANSFER_IN" };
const typeOf = (id: string) => types[id];
const row = (date: Date, category: string, amount: number, account = "bca") => ({
  date,
  account_app_id: account,
  category_app_id: category,
  amount,
});

describe("rangeSums", () => {
  const rows = [
    row(d(2026, 10, 1), "open", 1_000_000),
    row(d(2026, 10, 31), "food", 100_000),
    row(d(2026, 11, 1), "salary", 500_000),
    row(d(2026, 11, 15), "out", 200_000),
    row(d(2026, 11, 30), "food", 50_000),
    row(d(2026, 11, 30), "in", 25_000),
    row(d(2026, 12, 1), "food", 999),
    row(d(2026, 11, 10), "salary", 777, "cash"),
  ];
  it("splits before, in, out and after for the account; both ends included", () =>
    expect(rangeSums(rows, typeOf, "bca", d(2026, 11, 1), d(2026, 11, 30), "IDR")).toEqual({
      before: 900_000,
      moneyIn: 525_000,
      moneyOut: 250_000,
      after: 1_175_000,
      count: 4,
    }));
  it("counts an unknown category as money out, like the sheet", () =>
    expect(rangeSums([row(d(2026, 11, 2), "gone", 10)], typeOf, "bca", d(2026, 11, 1), d(2026, 11, 30), "IDR").moneyOut).toBe(10));
  it("rounds USD to cents", () =>
    expect(rangeSums([row(d(2026, 11, 2), "salary", 0.1), row(d(2026, 11, 3), "salary", 0.2)], typeOf, "bca", d(2026, 11, 1), d(2026, 11, 30), "USD").after).toBe(0.3));
});

describe("adjustmentFor", () => {
  it("more money than Prime knows: Adjustment In for the difference", () =>
    expect(adjustmentFor(4_500_000, 4_520_000, "IDR")).toEqual({ category: "Adjustment In", amount: 20_000, difference: 20_000 }));
  it("less money: Adjustment Out, the amount positive", () =>
    expect(adjustmentFor(4_500_000, 4_480_000, "IDR")).toEqual({ category: "Adjustment Out", amount: 20_000, difference: -20_000 }));
  it("nothing when they match after rounding", () => expect(adjustmentFor(10.004, 10, "USD")).toBeNull());
});
