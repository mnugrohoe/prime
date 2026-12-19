import { describe, expect, it } from "vitest";
import { daysBetween, urgencyOf } from "./urgency";

describe("urgency", () => {
  it("counts whole days across a month end and a leap year", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysBetween("2026-12-19", "2026-12-18")).toBe(-1);
  });

  it("puts a day into overdue, today, week or later", () => {
    const today = "2026-12-19";
    expect(urgencyOf("2026-12-18", today)).toBe("overdue");
    expect(urgencyOf("2026-12-19", today)).toBe("today");
    expect(urgencyOf("2026-12-26", today)).toBe("week");
    expect(urgencyOf("2026-12-27", today)).toBe("later");
  });

  it("gives a thing with no day no urgency", () => {
    expect(urgencyOf(null, "2026-12-19")).toBeNull();
  });
});
