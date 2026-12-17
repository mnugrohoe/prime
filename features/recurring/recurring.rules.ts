import { calendarDate } from "@/lib/dates";

// Recurring bills: periods, due dates and status (R2.1, docs/04-DATABASE.md "Recurring status").
// Pure: the status is computed from the payments every time, never stored (Q54).
//
// A period is a calendar span: a MONTHLY bill every n months has periods of n calendar months, starting
// with the month of `start_date`; YEARLY: n calendar years; WEEKLY: n weeks from the Monday of the
// start week; DAILY: n days from `start_date`. Each period has one due date inside it, from
// `recurring_schedule`: a weekday 1 (Monday) to 7 (Sunday), a day of the month 1 to 31 (a day the
// month does not have falls on its last day), or `MM-DD` (29 February falls on the 28th in other
// years). Without a schedule the start date gives it. A period counts when its due date is on or after
// `start_date` and, with an `end_date`, on or before it: nothing is due after `end_date`.
// A payment is a transaction with the bill's `recurring_app_id`; it pays the period that contains its date.

export const recurringTypes = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
export type RecurringType = (typeof recurringTypes)[number];

export interface Schedule {
  type: RecurringType;
  /** Every n days, weeks, months or years; at least 1. */
  interval: number;
  /** Weekday 1 to 7, day 1 to 31, `MM-DD`, or null for the start date's. */
  schedule: string | null;
  startDate: Date;
  endDate: Date | null;
}

export interface Period {
  /** Position from the start: 0 is the period that holds `start_date`. */
  index: number;
  start: Date;
  /** Exclusive. */
  end: Date;
  due: Date;
}

const DAY = 86_400_000;
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** 1 (Monday) to 7 (Sunday). */
const weekday = (date: Date) => ((date.getUTCDay() + 6) % 7) + 1;
const monthNumber = (date: Date) => date.getUTCFullYear() * 12 + date.getUTCMonth();
const fromMonthNumber = (n: number, day: number) => {
  const year = Math.floor(n / 12);
  const month = (n % 12) + 1;
  return calendarDate(year, month, Math.min(day, daysIn(year, month)));
};

/** The weekday, day of month, or month and day of the due date, from the schedule or the start date. */
function dueParts(s: Schedule): { weekday: number; day: number; month: number } {
  const text = s.schedule?.trim() ?? "";
  const start = { weekday: weekday(s.startDate), day: s.startDate.getUTCDate(), month: s.startDate.getUTCMonth() + 1 };
  if (s.type === "WEEKLY" && /^[1-7]$/.test(text)) return { ...start, weekday: Number(text) };
  if (s.type === "MONTHLY" && /^([1-9]|[12]\d|3[01])$/.test(text)) return { ...start, day: Number(text) };
  const md = text.match(/^(\d{2})-(\d{2})$/);
  if (s.type === "YEARLY" && md && Number(md[1]) >= 1 && Number(md[1]) <= 12 && Number(md[2]) >= 1 && Number(md[2]) <= 31)
    return { ...start, month: Number(md[1]), day: Number(md[2]) };
  return start;
}

const step = (s: Schedule) => Math.max(1, Math.floor(s.interval) || 1);

/** The period at a position (any integer, also before the start). */
export function periodAt(s: Schedule, index: number): Period {
  const n = step(s);
  const parts = dueParts(s);
  switch (s.type) {
    case "DAILY": {
      const start = addDays(s.startDate, index * n);
      return { index, start, end: addDays(start, n), due: start };
    }
    case "WEEKLY": {
      const monday = addDays(s.startDate, 1 - weekday(s.startDate));
      const start = addDays(monday, index * n * 7);
      return { index, start, end: addDays(start, n * 7), due: addDays(start, parts.weekday - 1) };
    }
    case "MONTHLY": {
      const first = monthNumber(s.startDate) + index * n;
      return { index, start: fromMonthNumber(first, 1), end: fromMonthNumber(first + n, 1), due: fromMonthNumber(first, parts.day) };
    }
    case "YEARLY": {
      const year = s.startDate.getUTCFullYear() + index * n;
      const due = calendarDate(year, parts.month, Math.min(parts.day, daysIn(year, parts.month)));
      return { index, start: calendarDate(year, 1, 1), end: calendarDate(year + n, 1, 1), due };
    }
  }
}

/** Position of the period that contains `date`. */
export function periodIndexOf(s: Schedule, date: Date): number {
  const n = step(s);
  switch (s.type) {
    case "DAILY":
      return Math.floor(Math.round((date.getTime() - s.startDate.getTime()) / DAY) / n);
    case "WEEKLY": {
      const monday = addDays(s.startDate, 1 - weekday(s.startDate));
      return Math.floor(Math.round((date.getTime() - monday.getTime()) / DAY) / (7 * n));
    }
    case "MONTHLY":
      return Math.floor((monthNumber(date) - monthNumber(s.startDate)) / n);
    case "YEARLY":
      return Math.floor((date.getUTCFullYear() - s.startDate.getUTCFullYear()) / n);
  }
}

/** True when the period's due date lies between the start and end dates (both included). */
export function counts(s: Schedule, period: Period): boolean {
  return period.due >= s.startDate && (s.endDate === null || period.due <= s.endDate);
}

/** Position of the first period that counts: 0, or 1 when the first due date falls before the start. */
export function firstIndex(s: Schedule): number {
  return counts(s, periodAt(s, 0)) ? 0 : 1;
}

/** Position of the last period that counts, or null for a bill without an end date. */
export function lastIndex(s: Schedule): number | null {
  if (s.endDate === null) return null;
  const last = periodIndexOf(s, s.endDate);
  return counts(s, periodAt(s, last)) ? last : last - 1;
}

/** Status of one period (Q54): paid; skipped when a later period is paid; overdue after its due date; else unpaid. */
export type PeriodStatus = "PAID" | "SKIPPED" | "OVERDUE" | "UNPAID";

export interface Payment {
  date: Date;
  amount: number;
}

export interface PeriodState extends Period {
  status: PeriodStatus;
  /** The payments of this period, oldest first. */
  payments: Payment[];
}

export interface BillState {
  /** Periods from the first that counts up to the current one (or the last, after the end date), newest first. */
  history: PeriodState[];
  /** The period that holds today, when it counts. */
  current: PeriodState | null;
  /** Unpaid periods whose due date has passed, oldest first. */
  overdue: PeriodState[];
  /** The next unpaid period whose due date is today or later, or null when the bill has ended. */
  next: Period | null;
  /** Amount of the latest payment, the guide for a variable bill. */
  lastPaidAmount: number | null;
  /** True after the end date's period, or when no period counts at all. */
  ended: boolean;
}

/** How many past periods `billState` lists, newest first. */
export const HISTORY_LENGTH = 12;

/** At most this many periods, up to the current one, are read for one bill's overdue list, the latest ones. */
export const OVERDUE_LIMIT = 500;

/** Everything a screen shows about one bill, from its schedule, its payments and today. */
export function billState(s: Schedule, payments: Payment[], today: Date, historyLength = HISTORY_LENGTH): BillState {
  const first = firstIndex(s);
  const last = lastIndex(s);
  const byIndex = new Map<number, Payment[]>();
  for (const payment of [...payments].sort((a, b) => a.date.getTime() - b.date.getTime())) {
    const index = periodIndexOf(s, payment.date);
    byIndex.set(index, [...(byIndex.get(index) ?? []), payment]);
  }
  const paidIndexes = [...byIndex.keys()].filter((i) => i >= first && (last === null || i <= last));
  const latestPaid = paidIndexes.length ? Math.max(...paidIndexes) : null;
  const latestPayment = payments.reduce<Payment | null>((a, b) => (!a || b.date >= a.date ? b : a), null);
  const lastPaidAmount = latestPayment?.amount ?? null;

  const todayIndex = periodIndexOf(s, today);
  const noPeriod = last !== null && last < first;
  const ended = noPeriod || (last !== null && todayIndex > last);
  const upTo = Math.min(todayIndex, last ?? todayIndex);

  const stateOf = (index: number): PeriodState => {
    const period = periodAt(s, index);
    const paid = byIndex.get(index) ?? [];
    const status: PeriodStatus =
      paid.length > 0 ? "PAID" : latestPaid !== null && index < latestPaid ? "SKIPPED" : period.due < today ? "OVERDUE" : "UNPAID";
    return { ...period, status, payments: paid };
  };

  const history: PeriodState[] = [];
  if (!noPeriod) for (let i = upTo; i >= first && history.length < historyLength; i--) history.push(stateOf(i));

  // overdue periods sit after the latest paid one, so they are few; read them all, not only the listed history, up to the
  // latest OVERDUE_LIMIT, so a bill started long ago cannot make every check walk its whole past (Cloudflare audit F-a3dad3c69a)
  const overdue: PeriodState[] = [];
  if (!noPeriod) for (let i = Math.max(first, (latestPaid ?? first - 1) + 1, upTo - OVERDUE_LIMIT + 1); i <= upTo; i++) {
    const state = stateOf(i);
    if (state.status === "OVERDUE") overdue.push(state);
  }

  const current = !noPeriod && todayIndex >= first && (last === null || todayIndex <= last) ? stateOf(todayIndex) : null;

  let next: Period | null = null;
  if (!ended) {
    for (let i = Math.max(first, todayIndex); last === null || i <= last; i++) {
      const state = stateOf(i);
      if (state.status !== "PAID" && state.due >= today) {
        next = periodAt(s, i);
        break;
      }
      if (i > todayIndex + 2) break; // the next two periods are paid ahead: nothing due soon
    }
  }

  return { history, current, overdue, next, lastPaidAmount, ended };
}

/** Days back an auto-pay bill still pays a period by itself: a night the job missed is caught up. */
export const AUTO_PAY_DAYS = 7;

/**
 * The periods an auto-pay bill pays by itself today (owner 2026-12-09): unpaid, due today or in the last
 * AUTO_PAY_DAYS days, oldest first. An older unpaid period stays overdue for the household to look at:
 * switching auto pay on never fills in months of payments.
 */
export function autoPayDue(state: BillState, today: Date, days = AUTO_PAY_DAYS): Period[] {
  const from = today.getTime() - days * 86_400_000;
  const due: Period[] = state.overdue.filter((p) => p.due.getTime() >= from && p.due.getTime() <= today.getTime());
  if (state.next && state.next.due.getTime() === today.getTime()) due.push(state.next);
  return due;
}
