import { describe, expect, it } from "vitest";
import { budgetMonth, parseMonth, shiftMonthKey } from "./budget.rules";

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
