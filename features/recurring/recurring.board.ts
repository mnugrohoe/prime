import { toIsoDay } from "@/lib/dates";
import { billState, counts, periodAt, periodIndexOf, type PeriodStatus } from "./recurring.rules";
import type { Recurring } from "./recurring.queries";

// The Recurring page's list (docs/02-DESIGN.md §3.10): every bill in the section it belongs to today,
// with what it shows. Pure; dates go out as ISO days so the list can cross to the client.

// "scheduled": this period is paid by an entry dated after today, entered ahead; it is not paid yet, and not due
// again either (redesign stage 4, audit: bills read "paid 25 Dec" on 18 Dec)
export const billSections = ["overdue", "week", "month", "later", "scheduled", "paid", "ended"] as const;
export type BillSection = (typeof billSections)[number];

export interface BillHistoryItem {
  due: string;
  status: PeriodStatus;
  /** The latest payment of the period. */
  paidDay: string | null;
  paidAmount: number | null;
}

export interface BillRow {
  appId: string;
  section: BillSection;
  /** The date the row shows: the oldest overdue, the next due, or the day it was paid this period. */
  day: string | null;
  /** The amount to pay: the last payment for a variable bill (marked ~), else the bill's. */
  amount: number;
  /** Overdue: the unpaid periods. */
  missed: number;
  /** When this bill is paid next (a paid or overdue bill also has one). */
  nextDue: string | null;
  /** The date Pay puts on the entry: inside the period it pays (the oldest overdue, else the next), never before today unless overdue. */
  payDay: string | null;
  /** Newest first. */
  history: BillHistoryItem[];
}

const DAY = 86_400_000;

export function billBoard(bills: Recurring[], payments: Record<string, { day: string; amount: number }[]>, today: Date): BillRow[] {
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  return bills.map((bill) => {
    const paid = (payments[bill.appId] ?? []).map((p) => ({ date: new Date(`${p.day}T00:00:00Z`), amount: p.amount }));
    const state = billState(
      { type: bill.type, interval: bill.interval, schedule: bill.schedule, startDate: bill.startDate, endDate: bill.endDate },
      paid,
      today,
    );
    const amount = bill.isVariable ? (state.lastPaidAmount ?? bill.amount) : bill.amount;
    const history = state.history.map((p) => {
      const last = p.payments.at(-1);
      return { due: toIsoDay(p.due), status: p.status, paidDay: last ? toIsoDay(last.date) : null, paidAmount: last?.amount ?? null };
    });
    const nextDue = state.next ? toIsoDay(state.next.due) : null;
    // a payment pays the period its date falls in (recurring.rules.ts)
    const oldest = state.overdue[0];
    const payDay = oldest
      ? toIsoDay(oldest.due)
      : state.next
        ? toIsoDay(state.next.start > today ? state.next.start : today)
        : null;
    const base = { appId: bill.appId, amount, history, nextDue, payDay, missed: 0 };
    if (!bill.active || state.ended) return { ...base, section: "ended" as const, day: null };
    if (state.overdue.length > 0) return { ...base, section: "overdue" as const, day: toIsoDay(state.overdue[0]!.due), missed: state.overdue.length };
    // "Paid this month" is a payment made this calendar month; a yearly bill paid in March waits under later
    const lastPaid = state.current?.status === "PAID" ? state.current.payments.at(-1)!.date : null;
    if (lastPaid && lastPaid > today) return { ...base, section: "scheduled" as const, day: toIsoDay(lastPaid) };
    if (lastPaid && lastPaid >= monthStart) return { ...base, section: "paid" as const, day: toIsoDay(lastPaid) };
    if (!state.next) return { ...base, section: lastPaid ? ("later" as const) : ("paid" as const), day: null };
    const due = state.next.due;
    const section = due.getTime() - today.getTime() < 7 * DAY ? "week" : due < monthEnd ? "month" : "later";
    return { ...base, section, day: toIsoDay(due) };
  });
}

/** The due days (`yyyy-MM-dd`) of a bill inside a month (`yyyy-MM`), for the calendar view. */
export function dueDaysIn(
  bill: { type: Recurring["type"]; interval: number; schedule: string | null; startDate: string; endDate: string | null },
  month: string,
): string[] {
  const s = {
    type: bill.type,
    interval: bill.interval,
    schedule: bill.schedule,
    startDate: new Date(`${bill.startDate}T00:00:00Z`),
    endDate: bill.endDate ? new Date(`${bill.endDate}T00:00:00Z`) : null,
  };
  const first = new Date(`${month}-01T00:00:00Z`);
  const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
  const days: string[] = [];
  // a period's due date sits inside it, so the periods that touch the month hold every due date in it
  for (let i = periodIndexOf(s, first) - 1; i <= periodIndexOf(s, new Date(next.getTime() - 86_400_000)) + 1; i++) {
    const period = periodAt(s, i);
    if (period.due >= first && period.due < next && counts(s, period)) days.push(toIsoDay(period.due));
  }
  return days;
}
