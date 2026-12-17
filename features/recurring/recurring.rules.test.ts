import { describe, expect, it } from "vitest";
import { calendarDate as d, todayIn } from "@/lib/dates";
import { autoPayDue, billState, OVERDUE_LIMIT, firstIndex, lastIndex, periodAt, periodIndexOf, type Schedule } from "./recurring.rules";

const day = (date: Date) => date.toISOString().slice(0, 10);
const monthly = (schedule: string | null, over: Partial<Schedule> = {}): Schedule => ({
  type: "MONTHLY",
  interval: 1,
  schedule,
  startDate: d(2026, 1, 1),
  endDate: null,
  ...over,
});

describe("periods", () => {
  it("monthly: the calendar month, due on the day", () => {
    const p = periodAt(monthly("5"), 11);
    expect([day(p.start), day(p.end), day(p.due)]).toEqual(["2026-12-01", "2027-01-01", "2026-12-05"]);
  });
  it("monthly: a day the month lacks falls on its last day", () => {
    expect(day(periodAt(monthly("31"), 1).due)).toBe("2026-02-28");
    expect(day(periodAt(monthly("31", { startDate: d(2028, 1, 1) }), 1).due)).toBe("2028-02-29");
    expect(day(periodAt(monthly("31"), 3).due)).toBe("2026-04-30");
  });
  it("monthly every 3 months: blocks of three months from the start month", () => {
    const s = monthly("10", { interval: 3 });
    expect(day(periodAt(s, 1).due)).toBe("2026-04-10");
    expect(periodIndexOf(s, d(2026, 6, 30))).toBe(1);
    expect(periodIndexOf(s, d(2026, 7, 1))).toBe(2);
  });
  it("yearly: MM-DD, 29 February on the 28th in other years", () => {
    const s: Schedule = { type: "YEARLY", interval: 1, schedule: "02-29", startDate: d(2027, 1, 1), endDate: null };
    expect(day(periodAt(s, 0).due)).toBe("2027-02-28");
    expect(day(periodAt(s, 1).due)).toBe("2028-02-29");
  });
  it("weekly: n weeks from the Monday of the start week, due on the weekday", () => {
    // 2026-12-02 is a Wednesday; the week starts Monday 2026-11-30
    const s: Schedule = { type: "WEEKLY", interval: 2, schedule: "5", startDate: d(2026, 12, 2), endDate: null };
    const p = periodAt(s, 1);
    expect([day(p.start), day(p.due), day(p.end)]).toEqual(["2026-12-14", "2026-12-18", "2026-12-28"]);
    expect(periodIndexOf(s, d(2026, 12, 13))).toBe(0);
    expect(periodIndexOf(s, d(2026, 12, 14))).toBe(1);
  });
  it("daily every 3 days from the start", () => {
    const s: Schedule = { type: "DAILY", interval: 3, schedule: null, startDate: d(2026, 12, 1), endDate: null };
    expect(day(periodAt(s, 2).due)).toBe("2026-12-07");
    expect(periodIndexOf(s, d(2026, 12, 6))).toBe(1);
  });
  it("without a schedule the start date gives the due day", () => {
    expect(day(periodAt(monthly(null, { startDate: d(2026, 1, 15) }), 2).due)).toBe("2026-03-15");
  });
  it("the first period counts only when its due date is not before the start", () => {
    expect(firstIndex(monthly("5", { startDate: d(2026, 1, 20) }))).toBe(1);
    expect(firstIndex(monthly("25", { startDate: d(2026, 1, 20) }))).toBe(0);
  });
  it("nothing is due after the end date", () => {
    expect(lastIndex(monthly("5", { endDate: d(2026, 6, 4) }))).toBe(4);
    expect(lastIndex(monthly("5", { endDate: d(2026, 6, 5) }))).toBe(5);
    expect(lastIndex(monthly("5"))).toBeNull();
  });
});

describe("billState", () => {
  const s = monthly("5");
  const pay = (y: number, m: number, dd: number, amount = 450000) => ({ date: d(y, m, dd), amount });

  it("a payment pays the period of its date; earlier unpaid periods are skipped (Q54)", () => {
    const state = billState(s, [pay(2026, 10, 5), pay(2026, 11, 4)], d(2026, 12, 3));
    const byMonth = Object.fromEntries(state.history.map((p) => [day(p.start).slice(0, 7), p.status]));
    expect(byMonth["2026-12"]).toBe("UNPAID");
    expect(byMonth["2026-11"]).toBe("PAID");
    expect(byMonth["2026-10"]).toBe("PAID");
    expect(byMonth["2026-09"]).toBe("SKIPPED");
    expect(state.overdue).toEqual([]);
    expect(day(state.next!.due)).toBe("2026-12-05");
  });
  it("unpaid periods after the latest payment and past their due date are overdue", () => {
    const state = billState(s, [pay(2026, 9, 5)], d(2026, 12, 6));
    expect(state.overdue.map((p) => day(p.due))).toEqual(["2026-10-05", "2026-11-05", "2026-12-05"]);
    expect(state.current?.status).toBe("OVERDUE");
    expect(day(state.next!.due)).toBe("2027-01-05");
  });
  it("the due day itself is not yet overdue", () => {
    expect(billState(s, [pay(2026, 11, 5)], d(2026, 12, 5)).current?.status).toBe("UNPAID");
  });
  it("paying the current period moves next to the following one", () => {
    const state = billState(s, [pay(2026, 12, 1, 470000)], d(2026, 12, 3));
    expect(state.current?.status).toBe("PAID");
    expect(day(state.next!.due)).toBe("2027-01-05");
    expect(state.lastPaidAmount).toBe(470000);
  });
  it("after the end date the bill has ended and nothing is next", () => {
    const state = billState(monthly("5", { endDate: d(2026, 3, 31) }), [pay(2026, 3, 5)], d(2026, 12, 3));
    expect(state.ended).toBe(true);
    expect(state.next).toBeNull();
    expect(state.current).toBeNull();
    expect(state.history[0]!.status).toBe("PAID");
  });
  it("history lists at most the given number of periods, newest first", () => {
    const state = billState(s, [], d(2026, 12, 3), 4);
    expect(state.history.map((p) => day(p.start).slice(0, 7))).toEqual(["2026-12", "2026-11", "2026-10", "2026-09"]);
    expect(state.overdue).toHaveLength(11);
  });
  it("reads only the latest overdue periods of a bill that started long ago", () => {
    const daily: Schedule = { type: "DAILY", interval: 1, schedule: null, startDate: d(1000, 1, 1), endDate: null };
    const state = billState(daily, [], d(2026, 12, 3));
    // the window holds today's period too, which is not overdue yet
    expect(state.overdue).toHaveLength(OVERDUE_LIMIT - 1);
    expect(day(state.overdue.at(-1)!.due)).toBe("2026-12-02");
  });
});

describe("autoPayDue", () => {
  const s = monthly("5");
  const pay = (y: number, m: number, dd: number) => ({ date: d(y, m, dd), amount: 450000 });
  const due = (payments: { date: Date; amount: number }[], today: Date) => {
    const state = billState(s, payments, today);
    return autoPayDue(state, today).map((p) => day(p.due));
  };

  // the midnight job starts at 17:00 UTC, which is 00:00 of the next day in Jakarta
  it("pays it from the first run of the due day", () => {
    expect(due([pay(2026, 11, 5)], todayIn("Asia/Jakarta", new Date("2026-12-04T17:00:00Z")))).toEqual(["2026-12-05"]);
  });
  it("pays the period due today", () => expect(due([pay(2026, 11, 5)], d(2026, 12, 5))).toEqual(["2026-12-05"]));
  it("catches up a period missed in the last week", () => expect(due([pay(2026, 11, 5)], d(2026, 12, 9))).toEqual(["2026-12-05"]));
  it("leaves a period paid, not yet due, or overdue for longer", () => {
    expect(due([pay(2026, 12, 5)], d(2026, 12, 9))).toEqual([]);
    expect(due([pay(2026, 11, 5)], d(2026, 12, 4))).toEqual([]);
    expect(due([pay(2026, 10, 5)], d(2026, 11, 20))).toEqual([]);
  });
});
