import { describe, expect, it } from "vitest";
import { calendarDate, formatDate, isCalendarDate, monthRange, parseDay, toCalendarDate, toIsoDay, todayIn } from "./dates";

describe("calendar dates", () => {
  it("are 00:00 UTC of the day", () => expect(calendarDate(2026, 8, 12).toISOString()).toBe("2026-08-12T00:00:00.000Z"));
  it("drop the time of day", () =>
    expect(toCalendarDate(new Date("2026-08-12T23:59:00Z")).toISOString()).toBe("2026-08-12T00:00:00.000Z"));
  it("are told apart from moments", () => {
    expect(isCalendarDate(calendarDate(2026, 1, 1))).toBe(true);
    expect(isCalendarDate(new Date("2026-01-01T07:00:00Z"))).toBe(false);
    expect(isCalendarDate(new Date("nope"))).toBe(false);
  });
});

describe("todayIn", () => {
  // 17:30 UTC on 5 Dec is already 6 Dec in Jakarta (UTC+7)
  const now = new Date("2026-12-05T17:30:00Z");
  it("uses the user's time zone", () => {
    expect(toIsoDay(todayIn("Asia/Jakarta", now))).toBe("2026-12-06");
    expect(toIsoDay(todayIn("UTC", now))).toBe("2026-12-05");
  });
});

describe("formatDate and toIsoDay", () => {
  it("write dd/MM/yyyy and yyyy-MM-dd", () => {
    expect(formatDate(calendarDate(2026, 3, 7))).toBe("07/03/2026");
    expect(toIsoDay(calendarDate(2026, 3, 7))).toBe("2026-03-07");
  });
});

describe("parseDay", () => {
  it("reads both formats", () => {
    expect(parseDay("2026-03-07")?.toISOString()).toBe("2026-03-07T00:00:00.000Z");
    expect(parseDay(" 07/03/2026 ")?.toISOString()).toBe("2026-03-07T00:00:00.000Z");
  });
  it("rejects days that do not exist", () => {
    expect(parseDay("31/02/2026")).toBeNull();
    expect(parseDay("2026-13-01")).toBeNull();
    expect(parseDay("29/02/2025")).toBeNull();
    expect(parseDay("29/02/2024")).not.toBeNull();
  });
  it("rejects other text", () => {
    expect(parseDay("")).toBeNull();
    expect(parseDay("7/3/2026")).toBeNull();
    expect(parseDay("tomorrow")).toBeNull();
  });
});

describe("monthRange", () => {
  it("runs from the 1st to the 1st of the next month", () => {
    const { start, end } = monthRange(calendarDate(2026, 8, 12));
    expect([toIsoDay(start), toIsoDay(end)]).toEqual(["2026-08-01", "2026-09-01"]);
  });
  it("crosses the year in December", () => {
    const { start, end } = monthRange(calendarDate(2026, 12, 31));
    expect([toIsoDay(start), toIsoDay(end)]).toEqual(["2026-12-01", "2027-01-01"]);
  });
});
