import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import { addMonths, dueState, nextDue } from "./maintenance.rules";

const day = calendarDate;

describe("addMonths", () => {
  it("keeps the day, or takes the month's last one", () => {
    expect(addMonths(day(2026, 1, 15), 6)).toEqual(day(2026, 7, 15));
    expect(addMonths(day(2026, 1, 31), 1)).toEqual(day(2026, 2, 28));
    expect(addMonths(day(2026, 11, 30), 3)).toEqual(day(2027, 2, 28));
  });
});

describe("nextDue", () => {
  it("counts from the last real service", () => {
    expect(nextDue({ intervalMonths: 6, intervalKm: 10_000 }, { date: day(2026, 1, 10), odometerKm: 40_000 })).toEqual({ date: day(2026, 7, 10), km: 50_000 });
  });
  it("has nothing to count from without a log, and no KM without an odometer", () => {
    expect(nextDue({ intervalMonths: 6, intervalKm: 10_000 }, null)).toEqual({ date: null, km: null });
    expect(nextDue({ intervalMonths: null, intervalKm: 10_000 }, { date: day(2026, 1, 10), odometerKm: null })).toEqual({ date: null, km: null });
  });
});

describe("dueState", () => {
  const today = day(2026, 6, 1);
  it("lets whichever comes first decide", () => {
    expect(dueState({ date: day(2026, 12, 1), km: 50_000 }, today, 50_100)).toEqual({ state: "overdue", days: 183, km: -100 });
    expect(dueState({ date: day(2026, 5, 31), km: 50_000 }, today, 41_000).state).toBe("overdue");
    expect(dueState({ date: day(2026, 6, 15), km: null }, today, null).state).toBe("soon");
    expect(dueState({ date: day(2026, 12, 1), km: 50_000 }, today, 49_500).state).toBe("soon");
    expect(dueState({ date: day(2026, 12, 1), km: 50_000 }, today, 45_000).state).toBe("later");
  });
  it("is due today but not yet overdue", () => {
    expect(dueState({ date: today, km: null }, today, null)).toEqual({ state: "soon", days: 0, km: null });
  });
  it("is unknown with nothing to measure", () => {
    expect(dueState({ date: null, km: 50_000 }, today, null).state).toBe("unknown");
  });
});
