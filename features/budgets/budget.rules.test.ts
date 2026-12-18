import { describe, expect, it } from "vitest";
import { budgetBar, budgetMonth, overColor, parseMonth, shiftMonthKey, splitLines } from "./budget.rules";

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
    expect(budgetBar(0, 100)).toEqual({ over: false, width: 0, depth: 0, mark: null });
    expect(budgetBar(40, 100)).toEqual({ over: false, width: 0.4, depth: 0, mark: null });
    expect(budgetBar(100, 100)).toEqual({ over: false, width: 1, depth: 0, mark: null });
  });
  it("fills an over bar with one color that deepens with how far over it is", () => {
    const a = budgetBar(103, 100);
    const b = budgetBar(195, 100);
    const c = budgetBar(436, 100);
    expect(a.over && b.over && c.over).toBe(true);
    expect(a.width).toBe(1);
    expect(a.depth).toBeCloseTo(0.0075);
    expect(b.depth).toBeCloseTo(0.2375);
    expect(c.depth).toBeCloseTo(0.84);
    expect(budgetBar(500, 100).depth).toBe(1);
    expect(budgetBar(900, 100).depth).toBe(1);
  });
  it("marks where the budget ended along an over bar", () => {
    expect(budgetBar(200, 100).mark).toBe(0.5);
    expect(budgetBar(400, 100).mark).toBe(0.25);
    expect(budgetBar(5, 0)).toEqual({ over: true, width: 1, depth: 1, mark: null });
  });
});

describe("overColor", () => {
  it("is the over color just past the budget and deepens to 55 % darker", () => {
    expect(overColor(0)).toBe("var(--destructive)");
    expect(overColor(0.5)).toBe("color-mix(in oklch, var(--destructive), black 28%)");
    expect(overColor(1)).toBe("color-mix(in oklch, var(--destructive), black 55%)");
  });
});

describe("splitLines", () => {
  it("keeps lines that still run this month or later apart from those that ended, newest end first", () => {
    const lines = [
      { id: "open", start: "2025-01-01", end: null },
      { id: "thisMonth", start: "2026-01-01", end: "2026-12-31" },
      { id: "later", start: "2027-01-01", end: "2027-06-30" },
      { id: "jul", start: "2025-07-01", end: "2025-07-31" },
      { id: "sep", start: "2025-09-01", end: "2025-09-30" },
    ];
    const { current, ended } = splitLines(lines, "2026-12");
    expect(current.map((l) => l.id)).toEqual(["open", "thisMonth", "later"]);
    expect(ended.map((l) => l.id)).toEqual(["sep", "jul"]);
  });
});
