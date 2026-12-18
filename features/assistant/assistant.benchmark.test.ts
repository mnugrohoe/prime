import { describe, expect, it } from "vitest";
import { balancesSummary, cashflowSummary, compareSummary, entriesSummary, passesEntryFilter, spendingSummary } from "./assistant.rules";

// A strict set of money questions with one known answer each (idea from Hudson Labs' finance benchmark, 2026-02): a case
// passes only when the figure is exactly right, a missing figure is stated as missing (zero rows, never a smoothed guess),
// and nothing is inferred. The tools do the arithmetic, so the model never has to; this keeps that arithmetic honest.

const cat = (name: string, spent: number) => ({ name, spent, budget: null });
const entry = (date: string, amount: number, income = false) => ({ date, description: "", category: "x", amount, currency: "IDR", ...(income ? { income } : {}) });

describe("money questions with one right answer", () => {
  it("top spending categories: the largest first, the total exact", () => {
    const out = spendingSummary([cat("Dining", 700_000), cat("Fuel", 300_000), cat("Gym", 0), cat("Rent", 2_000_000)], 2);
    expect(out.categories.map((c) => c.name)).toEqual(["Rent", "Dining"]);
    expect(out.totalIdr).toBe(3_000_000);
    expect(out.more).toBe(1);
  });
  it("this month against last month: the change is the exact difference", () => {
    const out = compareSummary([cat("Dining", 500_000)], [cat("Dining", 650_000)]);
    expect([out.firstIdr, out.secondIdr, out.changeIdr]).toEqual([500_000, 650_000, 150_000]);
  });
  it("a category with no spending in a period reads 0 there, it is not dropped or estimated", () => {
    expect(compareSummary([], [cat("Gym", 100_000)]).categories[0]).toMatchObject({ firstIdr: 0, secondIdr: 100_000, changeIdr: 100_000 });
  });
  it("a month with no rows counts as 0 income and 0 spent, never an average of its neighbours", () => {
    const out = cashflowSummary([
      { month: "2026-09", incomeIdr: 10_000_000, spentIdr: 4_000_000 },
      { month: "2026-10", incomeIdr: 0, spentIdr: 0 },
      { month: "2026-11", incomeIdr: 10_000_000, spentIdr: 4_000_000 },
    ]);
    expect(out.months[1]).toMatchObject({ incomeIdr: 0, spentIdr: 0, netIdr: 0 });
    expect(out.averageNetIdr).toBe(4_000_000);
  });
  it("months that spent more than came in are named exactly", () => {
    const out = cashflowSummary([
      { month: "2026-07", incomeIdr: 5, spentIdr: 6 },
      { month: "2026-08", incomeIdr: 6, spentIdr: 6 },
      { month: "2026-09", incomeIdr: 7, spentIdr: 6 },
    ]);
    expect(out.overspentMonths).toEqual(["2026-07"]);
  });
  it("every entry over an amount, and no other", () => {
    const rows = [entry("2026-12-01", 250_000), entry("2026-12-02", 200_000), entry("2026-12-03", 199_999), entry("2026-12-04", 900_000, true)];
    const kept = rows.filter((r) => passesEntryFilter({ amount: r.amount, income: r.income === true }, { min: 200_000, kind: "expense" }));
    expect(kept.map((r) => r.date)).toEqual(["2026-12-01", "2026-12-02"]);
  });
  it("the latest entries come newest first and the count of the rest is stated", () => {
    const out = entriesSummary([entry("2026-12-01", 1), entry("2026-12-03", 2), entry("2026-12-02", 3)], 2);
    expect(out.entries.map((e) => e.date)).toEqual(["2026-12-03", "2026-12-02"]);
    expect(out.more).toBe(1);
  });
  it("no accounts is a total of 0, said as such", () => {
    expect(balancesSummary([])).toMatchObject({ totalIdr: 0, accountCount: 0, accounts: [], more: 0 });
  });
});
