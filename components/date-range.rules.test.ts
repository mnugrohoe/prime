import { describe, expect, it } from "vitest";
import { isDay, rangeFromSelector, rangeLabel, sameRange, selectorFromRange } from "./date-range.rules";

describe("rangeFromSelector", () => {
  it("reads picked days, one day when there is no end, in order", () => {
    expect(rangeFromSelector({ period: "day", operator: "between", startDate: new Date(2026, 10, 3), endDate: new Date(2026, 10, 17) })).toEqual({ from: "2026-11-03", to: "2026-11-17" });
    expect(rangeFromSelector({ period: "day", operator: "between", startDate: new Date(2026, 10, 3) })).toEqual({ from: "2026-11-03", to: "2026-11-03" });
    expect(rangeFromSelector({ period: "day", operator: "between", startDate: new Date(2026, 10, 17), endDate: new Date(2026, 10, 3) })).toEqual({ from: "2026-11-03", to: "2026-11-17" });
    expect(rangeFromSelector({ period: "day", operator: "between" })).toBeNull();
  });

  it("turns months, quarters, half-years and years into their first and last days", () => {
    expect(rangeFromSelector({ period: "month", operator: "between", rangeStart: { year: 2026, value: 1 } })).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(rangeFromSelector({ period: "month", operator: "between", rangeStart: { year: 2025, value: 10 }, rangeEnd: { year: 2026, value: 0 } })).toEqual({ from: "2025-11-01", to: "2026-01-31" });
    expect(rangeFromSelector({ period: "quarter", operator: "between", rangeStart: { year: 2026, value: 3 } })).toEqual({ from: "2026-10-01", to: "2026-12-31" });
    expect(rangeFromSelector({ period: "half-year", operator: "between", rangeStart: { year: 2026, value: 0 } })).toEqual({ from: "2026-01-01", to: "2026-06-30" });
    expect(rangeFromSelector({ period: "year", operator: "between", rangeStart: { year: 2024, value: 0 }, rangeEnd: { year: 2025, value: 0 } })).toEqual({ from: "2024-01-01", to: "2025-12-31" });
    expect(rangeFromSelector({ period: "month", operator: "is", year: 2024, month: 1 })).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(rangeFromSelector({ period: "year", operator: "between" })).toBeNull();
  });
});

describe("selectorFromRange", () => {
  const all = ["day", "month", "quarter", "year"] as const;

  it("opens on the coarsest period the range fills exactly", () => {
    expect(selectorFromRange({ from: "2026-01-01", to: "2026-12-31" }, [...all])).toMatchObject({ period: "year", rangeStart: { year: 2026, value: 0 } });
    expect(selectorFromRange({ from: "2026-04-01", to: "2026-06-30" }, [...all])).toMatchObject({ period: "quarter", rangeStart: { year: 2026, value: 1 }, rangeEnd: { year: 2026, value: 1 } });
    expect(selectorFromRange({ from: "2026-11-01", to: "2026-11-30" }, [...all])).toMatchObject({ period: "month", month: 10 });
    expect(selectorFromRange({ from: "2026-11-01", to: "2026-11-30" }, ["day"])).toMatchObject({ period: "day" });
  });

  it("round-trips any range through the selector", () => {
    for (const range of [
      { from: "2026-11-03", to: "2026-11-17" },
      { from: "2025-11-01", to: "2026-01-31" },
      { from: "2026-01-01", to: "2027-12-31" },
    ]) {
      expect(rangeFromSelector(selectorFromRange(range, [...all]))).toEqual(range);
    }
  });

  it("opens empty on the first period offered", () => {
    expect(selectorFromRange(null, [...all])).toEqual({ period: "day", operator: "between" });
    expect(selectorFromRange(null, ["month", "day"])).toEqual({ period: "month", operator: "between" });
  });
});

describe("rangeLabel", () => {
  it("names whole months and years as such, other ranges by their days", () => {
    expect(rangeLabel({ from: "2026-11-01", to: "2026-11-30" }, "en-GB")).toBe("November 2026");
    expect(rangeLabel({ from: "2026-01-01", to: "2026-12-31" }, "en-GB")).toBe("2026");
    expect(rangeLabel({ from: "2026-11-17", to: "2026-11-17" }, "en-GB")).toBe("17 Nov 2026");
    expect(rangeLabel({ from: "2026-11-03", to: "2026-11-17" }, "en-GB")).toBe("3 – 17 Nov 2026");
    expect(rangeLabel({ from: "2026-01-01", to: "2026-03-31" }, "en-GB")).toMatch(/Jan.*Mar 2026/);
  });
});

describe("helpers", () => {
  it("checks days and compares ranges", () => {
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2024-02-29")).toBe(true);
    expect(sameRange(null, null)).toBe(true);
    expect(sameRange({ from: "2026-01-01", to: "2026-01-02" }, { from: "2026-01-01", to: "2026-01-02" })).toBe(true);
    expect(sameRange({ from: "2026-01-01", to: "2026-01-02" }, null)).toBe(false);
  });
});
