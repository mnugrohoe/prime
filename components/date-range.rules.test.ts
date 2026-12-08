import { describe, expect, it } from "vitest";
import type { DateSelectorValue } from "@/components/reui/date-selector";
import {
  draftFromRange,
  draftFromSelector,
  isDay,
  rangeLabel,
  rangeOfDraft,
  sameRange,
  selectorFromDraft,
  selectorFromRange,
} from "./date-range.rules";

/** The days a selector value means once applied: through the draft, as the field does it. */
const rangeFromSelector = (value: DateSelectorValue) => rangeOfDraft(draftFromSelector(value));

describe("the draft from a pick", () => {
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

describe("the draft as state (owner, 2026-12-08)", () => {
  const all = ["day", "month", "quarter", "year"] as const;

  it("keeps one pick open: the second end is null, and the grid still marks only the first", () => {
    const first = draftFromSelector({ period: "month", operator: "between", rangeStart: { year: 2026, value: 2 }, year: 2026, month: 2 });
    expect(first).toEqual({ period: "month", from: "2026-03-01", to: null });
    // drawn back, it is still half picked, so the next pick ends the range instead of starting over
    const drawn = selectorFromDraft(first);
    expect(drawn.rangeStart).toEqual({ year: 2026, value: 2 });
    expect(drawn.rangeEnd).toBeUndefined();
    expect(rangeOfDraft(first)).toEqual({ from: "2026-03-01", to: "2026-03-31" });
  });

  it("puts the ends in order whichever is picked first", () => {
    expect(draftFromSelector({ period: "month", operator: "between", rangeStart: { year: 2026, value: 2 }, rangeEnd: { year: 2026, value: 0 } })).toEqual({ period: "month", from: "2026-01-01", to: "2026-03-31" });
  });

  it("opens on the coarsest tab that shows the range, and days that are not whole months on Day", () => {
    expect(draftFromRange({ from: "2026-04-01", to: "2026-06-30" }, [...all])).toEqual({ period: "quarter", from: "2026-04-01", to: "2026-06-30" });
    expect(draftFromRange({ from: "2026-11-03", to: "2026-11-17" }, ["month", "day"])).toEqual({ period: "day", from: "2026-11-03", to: "2026-11-17" });
    expect(draftFromRange(null, ["month", "day"])).toEqual({ period: "month", from: null, to: null });
  });

  it("draws any applied range and reads it back unchanged", () => {
    for (const range of [
      { from: "2026-11-03", to: "2026-11-17" },
      { from: "2025-11-01", to: "2026-01-31" },
      { from: "2026-01-01", to: "2027-12-31" },
      { from: "2026-11-01", to: "2026-11-30" },
    ]) {
      const draft = draftFromRange(range, [...all]);
      expect(rangeOfDraft(draftFromSelector(selectorFromDraft(draft)))).toEqual(range);
    }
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
