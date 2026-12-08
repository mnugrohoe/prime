import { describe, expect, it } from "vitest";
import { budgetBar, budgetMonth, parseMonth, shiftMonthKey } from "./budget.rules";

describe("budgetMonth", () => {
  it("adds a group's subcategories to its spending and puts the most used first", () => {
    const parent: Record<string, string> = { fuel: "transport", parking: "transport" };
    const rows = budgetMonth(
      new Map([
        ["transport", 1_000_000],
        ["food", 2_000_000],
      ]),
      new Map([
        ["fuel", 600_000],
        ["parking", 100_000],
        ["transport", 50_000],
        ["food", 500_000],
        ["other", 9_000_000],
      ]),
      (id) => parent[id] ?? null,
    );
    expect(rows).toEqual([
      { categoryAppId: "transport", budget: 1_000_000, spent: 750_000 },
      { categoryAppId: "food", budget: 2_000_000, spent: 500_000 },
    ]);
  });
});

describe("months", () => {
  it("reads yyyy-MM and steps across a year", () => {
    expect(parseMonth("2026-12")).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("2026-13")).toBeNull();
    expect(shiftMonthKey("2026-12", 1)).toBe("2027-01");
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");
  });
});

describe("budgetBar", () => {
  it("paints up to the budget in primary over grey", () => {
    expect(budgetBar(0, 100)).toEqual({ base: null, fill: -1, width: 0 });
    expect(budgetBar(40, 100)).toEqual({ base: null, fill: -1, width: 0.4 });
    expect(budgetBar(100, 100)).toEqual({ base: null, fill: -1, width: 1 });
  });
  it("draws each further 100 % over the band before it, a step darker", () => {
    expect(budgetBar(150, 100)).toEqual({ base: -1, fill: 0, width: 0.5 });
    expect(budgetBar(250, 100)).toEqual({ base: 0, fill: 1, width: 0.5 });
    expect(budgetBar(350, 100)).toEqual({ base: 1, fill: 2, width: 0.5 });
    expect(budgetBar(450, 100)).toEqual({ base: 2, fill: 3, width: 0.5 });
  });
  it("keeps the darkest pair for 500–600 % and fills the bar from 600 %", () => {
    expect(budgetBar(550, 100)).toEqual({ base: 2, fill: 3, width: 0.5 });
    expect(budgetBar(600, 100)).toEqual({ base: 3, fill: 3, width: 1 });
    expect(budgetBar(5, 0)).toEqual({ base: 3, fill: 3, width: 1 });
  });
});
