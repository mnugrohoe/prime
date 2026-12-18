import { describe, expect, it } from "vitest";
import { cashflowSummary, compareSummary, passesEntryFilter } from "./assistant.rules";

const row = (name: string, spent: number) => ({ name, spent, budget: null });

describe("compareSummary", () => {
  it("shows each total, the change and the categories that moved most", () => {
    const out = compareSummary([row("Dining", 500_000), row("Fuel", 300_000)], [row("Dining", 800_000), row("Fuel", 290_000), row("Gym", 100_000)]);
    expect(out).toMatchObject({ firstIdr: 800_000, secondIdr: 1_190_000, changeIdr: 390_000 });
    expect(out.categories.map((c) => c.name)).toEqual(["Dining", "Gym", "Fuel"]);
    expect(out.categories[1]).toEqual({ name: "Gym", firstIdr: 0, secondIdr: 100_000, changeIdr: 100_000 });
  });
  it("leaves out a category that did not change and cuts the rest", () => {
    const out = compareSummary([row("A", 10), row("B", 20), row("C", 30)], [row("A", 10), row("B", 25), row("C", 90)], 1);
    expect(out.categories.map((c) => c.name)).toEqual(["C"]);
    expect(out.more).toBe(1);
  });
});

describe("cashflowSummary", () => {
  const months = [
    { month: "2026-10", incomeIdr: 10_000_000, spentIdr: 8_000_000 },
    { month: "2026-11", incomeIdr: 10_000_000, spentIdr: 11_000_000 },
    { month: "2026-12", incomeIdr: 12_000_000, spentIdr: 9_000_000 },
  ];
  it("averages what was left and names the months that spent more than came in", () => {
    const out = cashflowSummary(months);
    expect(out.averageNetIdr).toBe(1_333_333);
    expect(out.overspentMonths).toEqual(["2026-11"]);
    expect(out.months.map((m) => m.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
  });
  it("keeps the newest months when it has to cut, and says how many it left out", () => {
    const out = cashflowSummary(months, 2);
    expect(out.months.map((m) => m.month)).toEqual(["2026-11", "2026-12"]);
    expect(out.more).toBe(1);
  });
  it("has nothing to average with no months", () => {
    expect(cashflowSummary([]).averageNetIdr).toBe(0);
  });
});

describe("passesEntryFilter", () => {
  it("keeps an entry within the amounts and of the asked kind", () => {
    expect(passesEntryFilter({ amount: 250_000, income: false }, { min: 200_000 })).toBe(true);
    expect(passesEntryFilter({ amount: 150_000, income: false }, { min: 200_000 })).toBe(false);
    expect(passesEntryFilter({ amount: 150_000, income: false }, { max: 100_000 })).toBe(false);
    expect(passesEntryFilter({ amount: 1, income: true }, { kind: "expense" })).toBe(false);
    expect(passesEntryFilter({ amount: 1, income: true }, { kind: "income" })).toBe(true);
    expect(passesEntryFilter({ amount: 1, income: false }, {})).toBe(true);
  });
});
