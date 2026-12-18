// The calendar (R4.2, 10: 3.5 #2; docs/02-DESIGN.md §3.15): one month of bills, important dates and
// services due, with each day's money in and out. Pure; days are `yyyy-MM-dd`, months `yyyy-MM`.

export type CalendarKind = "bill" | "date" | "service";
export type CalendarState = "due" | "overdue" | "paid" | "skipped";

export interface CalendarItem {
  key: string;
  kind: CalendarKind;
  day: string;
  title: string;
  /** The bill's amount in its account's currency; null for dates and services. */
  amount: number | null;
  accountAppId: string | null;
  state: CalendarState;
  /** The page that holds it. */
  href: string;
}

export interface DayTotal {
  in: number;
  out: number;
}

/** `yyyy-MM` when the text is a real month, else null. */
export function parseCalendarMonth(text: string | undefined): string | null {
  if (!text || !/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return null;
  const year = Number(text.slice(0, 4));
  return year >= 2000 && year <= 2100 ? text : null;
}

const atDay = (day: string) => new Date(`${day}T00:00:00Z`);

/** The same day `years` later, or the month's last day (29 February in a common year is the 28th). */
function shiftYears(date: Date, years: number): Date {
  const year = date.getUTCFullYear() + years;
  const last = new Date(Date.UTC(year, date.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, date.getUTCMonth(), Math.min(date.getUTCDate(), last)));
}

/**
 * The day an important date falls on inside `month`, or null: the date itself, or a repeat every
 * `everyYears` years (yearly is every 1). A repeat never comes before the first date.
 */
export function dateIn(item: { date: Date; repeat: "NONE" | "YEARLY"; everyYears: number }, month: string): string | null {
  const year = Number(month.slice(0, 4));
  const first = item.date.getUTCFullYear();
  const ofMonth = (date: Date) => (date.toISOString().slice(0, 7) === month ? date.toISOString().slice(0, 10) : null);
  if (item.repeat === "NONE" || year === first) return ofMonth(item.date);
  const step = Math.max(1, item.everyYears);
  if (year < first || (year - first) % step !== 0) return null;
  return ofMonth(shiftYears(item.date, year - first));
}

/** The calendar's items sorted by day, then overdue first, then by kind and title. */
export function sortItems(items: CalendarItem[]): CalendarItem[] {
  const kindOrder: Record<CalendarKind, number> = { bill: 0, service: 1, date: 2 };
  return [...items].sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      Number(b.state === "overdue") - Number(a.state === "overdue") ||
      kindOrder[a.kind] - kindOrder[b.kind] ||
      a.title.localeCompare(b.title),
  );
}

/** A bill's state on one due day, from the bill's history (a day not in it is still to come). */
export function billDayState(status: string | undefined): CalendarState {
  return status === "OVERDUE" ? "overdue" : status === "PAID" ? "paid" : status === "SKIPPED" ? "skipped" : "due";
}

/** A day's money in and out and what is left, rounded to the rupiah. */
export function dayNet(total: DayTotal | undefined): { in: number; out: number; net: number } {
  const inSum = Math.round(total?.in ?? 0);
  const out = Math.round(total?.out ?? 0);
  return { in: inSum, out, net: inSum - out };
}

/** Every day of a month, for checks and the day list. */
export function daysOf(month: string): string[] {
  const first = atDay(`${month}-01`);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export interface MonthSources {
  /** Each bill with its due days in the month and the state its history gives a day (none: still to come). */
  bills: { appId: string; name: string; amount: number; accountAppId: string | null; days: { day: string; status?: string }[] }[];
  dates: { appId: string; title: string; date: Date; repeat: "NONE" | "YEARLY"; everyYears: number; active: boolean }[];
  /** The next service of each rule in use (due null: only the odometer says when). */
  services: { ruleAppId: string; name: string; due: string | null; overdue: boolean }[];
}

/** Everything that falls in `month`, sorted for the day list. */
export function monthItems(sources: MonthSources, month: string): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const bill of sources.bills)
    for (const { day, status } of bill.days)
      if (day.startsWith(month))
        items.push({ key: `bill:${bill.appId}:${day}`, kind: "bill", day, title: bill.name, amount: bill.amount, accountAppId: bill.accountAppId, state: billDayState(status), href: "/recurring" });
  for (const date of sources.dates) {
    const day = date.active ? dateIn(date, month) : null;
    if (day) items.push({ key: `date:${date.appId}`, kind: "date", day, title: date.title, amount: null, accountAppId: null, state: "due", href: "/important-dates" });
  }
  for (const service of sources.services)
    if (service.due?.startsWith(month))
      items.push({
        key: `service:${service.ruleAppId}`,
        kind: "service",
        day: service.due,
        title: service.name,
        amount: null,
        accountAppId: null,
        state: service.overdue ? "overdue" : "due",
        href: "/maintenance",
      });
  return sortItems(items);
}
