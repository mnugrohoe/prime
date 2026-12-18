import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import { billBoard, dueDaysIn } from "./recurring.board";
import type { Recurring } from "./recurring.queries";

const bill = (over: Partial<Recurring>): Recurring => ({
  appId: "b",
  name: "Internet",
  amount: 450_000,
  isVariable: false,
  categoryAppId: "c",
  accountAppId: "a",
  type: "MONTHLY",
  interval: 1,
  schedule: null,
  startDate: calendarDate(2026, 1, 5),
  endDate: null,
  remindSchedule: null,
  debtAppId: null,
  remarks: null,
  autoPay: false,
  active: true,
  ...over,
});

const today = calendarDate(2026, 12, 8);

describe("billBoard", () => {
  it("puts a bill unpaid after its due date under overdue, from the oldest unpaid period", () => {
    const [row] = billBoard([bill({})], { b: [{ day: "2026-10-05", amount: 450_000 }] }, today);
    expect(row).toMatchObject({ section: "overdue", day: "2026-11-05", missed: 2, payDay: "2026-11-05" });
  });

  it("puts a bill paid in this period under paid, with the day it was paid", () => {
    const [row] = billBoard([bill({ schedule: "20" })], { b: [{ day: "2026-12-02", amount: 450_000 }] }, today);
    expect(row).toMatchObject({ section: "paid", day: "2026-12-02", nextDue: "2027-01-20" });
  });

  it("keeps a bill paid by an entry dated after today apart: entered ahead, not paid yet, and not due again", () => {
    const [row] = billBoard([bill({ schedule: "20" })], { b: [{ day: "2026-11-20", amount: 450_000 }, { day: "2026-12-20", amount: 450_000 }] }, today);
    expect(row).toMatchObject({ section: "scheduled", day: "2026-12-20" });
  });

  it("sorts what is coming by its due date: this week, later this month, later", () => {
    const paidNov = { b: [{ day: "2026-11-10", amount: 1 }] };
    expect(billBoard([bill({ schedule: "10" })], paidNov, today)[0]).toMatchObject({ section: "week", day: "2026-12-10", payDay: "2026-12-08" });
    expect(billBoard([bill({ schedule: "28" })], paidNov, today)[0]).toMatchObject({ section: "month", day: "2026-12-28" });
    const yearly = bill({ type: "YEARLY", schedule: "03-01", startDate: calendarDate(2026, 3, 1) });
    expect(billBoard([yearly], { b: [{ day: "2026-03-01", amount: 1 }] }, today)[0]).toMatchObject({ section: "later", day: "2027-03-01", payDay: "2027-01-01" });
  });

  it("shows the last payment for a variable bill and puts an ended one last", () => {
    const [variable] = billBoard([bill({ isVariable: true, schedule: "28" })], { b: [{ day: "2026-11-27", amount: 830_000 }] }, today);
    expect(variable!.amount).toBe(830_000);
    const [ended] = billBoard([bill({ endDate: calendarDate(2026, 6, 30) })], {}, today);
    expect(ended!.section).toBe("ended");
  });
});

describe("dueDaysIn", () => {
  const base = { interval: 1, schedule: null, startDate: "2026-01-05", endDate: null };
  it("finds a monthly bill's day, and nothing before it starts or after it ends", () => {
    expect(dueDaysIn({ ...base, type: "MONTHLY" }, "2026-12")).toEqual(["2026-12-05"]);
    expect(dueDaysIn({ ...base, type: "MONTHLY" }, "2025-12")).toEqual([]);
    expect(dueDaysIn({ ...base, type: "MONTHLY", endDate: "2026-06-30" }, "2026-07")).toEqual([]);
  });
  it("finds every week of a weekly bill and skips the off months of a two-monthly one", () => {
    expect(dueDaysIn({ ...base, type: "WEEKLY", schedule: "1" }, "2026-12")).toEqual(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(dueDaysIn({ ...base, type: "MONTHLY", interval: 2 }, "2026-02")).toEqual([]);
    expect(dueDaysIn({ ...base, type: "MONTHLY", interval: 2 }, "2026-03")).toEqual(["2026-03-05"]);
  });
});
