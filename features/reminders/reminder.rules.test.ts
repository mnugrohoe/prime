import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import {
  billReminders,
  billStatus,
  cardPaid,
  cardReminders,
  cardStatus,
  digestCounts,
  planReminders,
  reminderOffsets,
  type Bill,
  type Card,
  type Row,
serviceReminders, serviceStatus, dateReminders, dateStatus } from "./reminder.rules";

const day = (month: number, d: number) => calendarDate(2026, month, d);

const bill: Bill = {
  appId: "b1",
  name: "Internet",
  type: "MONTHLY",
  interval: 1,
  schedule: "20",
  startDate: day(10, 1),
  endDate: null,
  remindSchedule: null,
  autoPay: false,
  active: true,
};
const paidOctNov = [
  { date: day(10, 20), amount: 100 },
  { date: day(11, 20), amount: 100 },
];

const card: Card = { appId: "c1", name: "Visa", type: "CREDIT_CARD", active: true, dueDay: 5, statementDay: 20 };

describe("reminderOffsets", () => {
  it("reads both formats, earliest first", () => {
    expect(reminderOffsets("1,7, 3")).toEqual([7, 3, 1]);
    expect(reminderOffsets("every:2x3")).toEqual([4, 2, 0]);
  });
  it("falls back to 3, 1 and 0", () => {
    for (const text of [null, "", "soon", "every:2x0"]) expect(reminderOffsets(text)).toEqual([3, 1, 0]);
  });
});

describe("billReminders", () => {
  it("asks for the next period from the earliest reminder day", () => {
    expect(billReminders(bill, paidOctNov, day(12, 16))).toEqual([]);
    expect(billReminders(bill, paidOctNov, day(12, 17))).toEqual([{ sourceType: "RECURRING", sourceId: "b1", dueDay: "2026-12-20", title: "Internet" }]);
    expect(billReminders({ ...bill, remindSchedule: "7" }, paidOctNov, day(12, 13))).toHaveLength(1);
  });
  it("keeps the latest overdue period", () => {
    expect(billReminders(bill, [], day(12, 1)).map((w) => w.dueDay)).toEqual(["2026-11-20"]);
  });
  it("skips auto pay and inactive bills", () => {
    expect(billReminders({ ...bill, autoPay: true }, [], day(12, 19))).toEqual([]);
    expect(billReminders({ ...bill, active: false }, [], day(12, 19))).toEqual([]);
  });
});

describe("billStatus", () => {
  it("is done once the period is paid", () => {
    expect(billStatus(bill, paidOctNov, day(12, 20), day(12, 18))).toBe("PENDING");
    expect(billStatus(bill, [{ date: day(12, 18), amount: 100 }], day(12, 20), day(12, 18))).toBe("DONE");
  });
  it("is skipped when a later period is paid, the bill is gone or its day moved", () => {
    expect(billStatus(bill, [{ date: day(12, 2), amount: 100 }], day(11, 20), day(12, 18))).toBe("SKIPPED");
    expect(billStatus(undefined, [], day(12, 20), day(12, 18))).toBe("SKIPPED");
    expect(billStatus({ ...bill, schedule: "25" }, [], day(12, 20), day(12, 18))).toBe("SKIPPED");
  });
  it("keeps one row for an unpaid bill, its latest month", () => {
    // October to December unpaid
    expect([day(10, 20), day(11, 20), day(12, 20)].map((due) => billStatus(bill, [], due, day(12, 22)))).toEqual(["SKIPPED", "SKIPPED", "PENDING"]);
    // the next month coming up does not clear the overdue one
    expect(billStatus(bill, [], day(11, 20), day(12, 18))).toBe("PENDING");
  });
});

describe("cardPaid", () => {
  const rows = [
    { date: day(11, 10), amount: -500 },
    // after the 20 November statement: the next payment's
    { date: day(11, 25), amount: -200 },
  ];
  it("needs the statement's amount, not the whole balance", () => {
    expect(cardPaid(20, rows, day(12, 5), day(12, 3))).toBe(false);
    expect(cardPaid(20, [...rows, { date: day(12, 1), amount: 300 }], day(12, 5), day(12, 3))).toBe(false);
    expect(cardPaid(20, [...rows, { date: day(12, 1), amount: 500 }], day(12, 5), day(12, 3))).toBe(true);
  });
  it("without a statement day, is paid when the card owes nothing", () => {
    expect(cardPaid(null, rows, day(12, 5), day(12, 3))).toBe(false);
    expect(cardPaid(null, [...rows, { date: day(12, 1), amount: 700 }], day(12, 5), day(12, 3))).toBe(true);
  });
});

describe("cardReminders and cardStatus", () => {
  const rows = [{ date: day(11, 10), amount: -500 }];
  it("asks for the payment day three days ahead", () => {
    expect(cardReminders(card, rows, day(12, 1))).toEqual([]);
    expect(cardReminders(card, rows, day(12, 2))).toEqual([{ sourceType: "CARD_DUE", sourceId: "c1", dueDay: "2026-12-05", title: "Visa" }]);
    expect(cardReminders(card, [], day(12, 2))).toEqual([]);
  });
  it("skips a moved payment day or an archived card", () => {
    expect(cardStatus(card, rows, day(12, 5), day(12, 6))).toBe("PENDING");
    expect(cardStatus({ ...card, dueDay: 7 }, rows, day(12, 5), day(12, 6))).toBe("SKIPPED");
    expect(cardStatus({ ...card, active: false }, rows, day(12, 5), day(12, 6))).toBe("SKIPPED");
  });
});

describe("planReminders", () => {
  const want = { sourceType: "RECURRING" as const, sourceId: "b1", dueDay: "2026-12-20", title: "Internet" };
  const row: Row = { ...want, id: "r1", status: "PENDING", doneBy: null };
  it("creates once and changes nothing on a second run", () => {
    expect(planReminders([], [want], () => "PENDING")).toEqual({ create: [want], update: [] });
    expect(planReminders([row], [want], () => "PENDING")).toEqual({ create: [], update: [] });
  });
  it("settles a paid row and leaves it settled", () => {
    expect(planReminders([row], [], () => "DONE").update).toEqual([{ id: "r1", status: "DONE", title: "Internet" }]);
    expect(planReminders([{ ...row, status: "DONE" }], [], () => "PENDING").update).toEqual([]);
  });
  it("reopens a row the job settled when it is wanted again, never a member's", () => {
    expect(planReminders([{ ...row, status: "DONE" }], [want], () => "PENDING").update).toHaveLength(1);
    expect(planReminders([{ ...row, status: "DONE", doneBy: "u1" }], [want], () => "PENDING")).toEqual({ create: [], update: [] });
  });
});

describe("digestCounts", () => {
  it("sorts the open reminders into overdue, today and coming up", () => {
    expect(digestCounts(["2026-12-10", "2026-12-15", "2026-12-15", "2026-12-18"], "2026-12-15")).toEqual({ overdue: 1, today: 2, soon: 1 });
    expect(digestCounts([], "2026-12-15")).toEqual({ overdue: 0, today: 0, soon: 0 });
  });
});

describe("service reminders (R3.4)", () => {
  const today = new Date("2026-06-10");
  const service = { appId: "r1", name: "Brio: oil", due: "2026-06-12", active: true };
  it("asks for the row once the date is near or past", () => {
    expect(serviceReminders(service, today)).toEqual([{ sourceType: "MAINTENANCE", sourceId: "r1", dueDay: "2026-06-12", title: "Brio: oil" }]);
    expect(serviceReminders({ ...service, due: "2026-05-01" }, today)).toHaveLength(1);
    expect(serviceReminders({ ...service, due: "2026-07-01" }, today)).toEqual([]);
    expect(serviceReminders({ ...service, due: null }, today)).toEqual([]);
    expect(serviceReminders({ ...service, active: false }, today)).toEqual([]);
  });
  it("is done once a service moved the date on, and skipped when the rule stops counting", () => {
    expect(serviceStatus(service, "2026-06-12")).toBe("PENDING");
    expect(serviceStatus({ ...service, due: "2026-09-12" }, "2026-06-12")).toBe("DONE");
    expect(serviceStatus({ ...service, due: null }, "2026-06-12")).toBe("SKIPPED");
    expect(serviceStatus({ ...service, active: false }, "2026-06-12")).toBe("SKIPPED");
    expect(serviceStatus(undefined, "2026-06-12")).toBe("SKIPPED");
  });
});

describe("important date reminders (R4.1)", () => {
  const today = new Date("2026-06-10");
  const date = { appId: "d1", title: "Birthday", next: "2026-06-15", remindSchedule: "7,1", active: true };
  it("asks for the row from the first day of its schedule", () => {
    expect(dateReminders(date, today)).toEqual([{ sourceType: "IMPORTANT_DATE", sourceId: "d1", dueDay: "2026-06-15", title: "Birthday" }]);
    expect(dateReminders({ ...date, next: "2026-07-01" }, today)).toEqual([]);
    expect(dateReminders({ ...date, active: false }, today)).toEqual([]);
    expect(dateReminders({ ...date, next: null }, today)).toEqual([]);
  });
  it("is done after its day and skipped when deleted or moved", () => {
    expect(dateStatus(date, "2026-06-15", today)).toBe("PENDING");
    expect(dateStatus({ ...date, next: "2027-06-01" }, "2026-06-01", today)).toBe("DONE");
    expect(dateStatus(date, "2026-06-20", today)).toBe("SKIPPED");
    expect(dateStatus(undefined, "2026-06-15", today)).toBe("SKIPPED");
  });
});
