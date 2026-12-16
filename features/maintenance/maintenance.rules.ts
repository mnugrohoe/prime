import { calendarDate, monthRange } from "@/lib/dates";

// When the next service is due (R3.2, 10: 3.4 #2). Pure.

export interface RuleInterval {
  intervalMonths: number | null;
  intervalKm: number | null;
}

export interface LastService {
  date: Date;
  odometerKm: number | null;
}

export interface NextDue {
  date: Date | null;
  km: number | null;
}

/** The same day `months` later, or the month's last day when it has no such day (31 January + 1). */
export function addMonths(date: Date, months: number): Date {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return calendarDate(year, month, Math.min(date.getUTCDate(), new Date(monthRange(calendarDate(year, month, 1)).end.getTime() - 86_400_000).getUTCDate()));
}

/** Counted from the last real service; nothing is due before the first one is logged. */
export function nextDue(rule: RuleInterval, last: LastService | null): NextDue {
  return {
    date: last && rule.intervalMonths ? addMonths(last.date, rule.intervalMonths) : null,
    km: last && rule.intervalKm && last.odometerKm !== null ? last.odometerKm + rule.intervalKm : null,
  };
}

export type DueState = "overdue" | "soon" | "later" | "unknown";

export const SOON_DAYS = 14;
export const SOON_KM = 500;

export interface Due {
  state: DueState;
  /** Days until the date is due; below 0 when past. Null without a date. */
  days: number | null;
  /** Kilometres until the odometer is due; below 0 when past. Null without an odometer. */
  km: number | null;
}

/** With months and KM both, the one that comes first decides (10: 3.4 #2). */
export function dueState(due: NextDue, today: Date, odometerKm: number | null): Due {
  const days = due.date ? Math.round((due.date.getTime() - today.getTime()) / 86_400_000) : null;
  const km = due.km !== null && odometerKm !== null ? due.km - odometerKm : null;
  const is = (maxDays: number, maxKm: number) => (days !== null && days <= maxDays) || (km !== null && km <= maxKm);
  const state = days === null && km === null ? "unknown" : is(-1, 0) ? "overdue" : is(SOON_DAYS, SOON_KM) ? "soon" : "later";
  return { state, days, km };
}
