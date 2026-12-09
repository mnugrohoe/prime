import type { DateSelectorPeriodType, DateSelectorValue } from "@/components/reui/date-selector";

// The shared date range (DESIGN.md §9, "Date ranges"): whole days, both ends included, as `yyyy-MM-dd`.
// Converts to and from the ReUI date selector's value, which picks days, months, quarters, half-years
// or years, and names a range in the reader's language. Pure, no React.

export interface DayRange {
  from: string;
  to: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real `yyyy-MM-dd` day. */
export function isDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const utcDay = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
/** The picker's days are local dates: read their local parts, never a UTC shift. */
export const localDay = (date: Date) => utcDay(date.getFullYear(), date.getMonth(), date.getDate());
export const localDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

/** Months each step of a period type spans (day is handled apart). */
const monthsPer: Record<Exclude<DateSelectorPeriodType, "day">, number> = { month: 1, quarter: 3, "half-year": 6, year: 12 };

function monthIndex(day: string): number {
  return Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
}

const isMonthStart = (day: string) => day.endsWith("-01");
const isMonthEnd = (day: string) => {
  const [y, m] = day.split("-").map(Number) as [number, number];
  return day === utcDay(y, m, 0);
};

/** Whole months from the first day of one to the last day of another, as month indexes; else null. */
function wholeMonths(range: DayRange): { first: number; last: number } | null {
  if (!isMonthStart(range.from) || !isMonthEnd(range.to)) return null;
  return { first: monthIndex(range.from), last: monthIndex(range.to) };
}

/**
 * The selector's starting value for a range: the coarsest allowed period that covers it exactly
 * (2026 as a year, Q1 as a quarter, November as a month), else the days.
 */
export function selectorFromRange(range: DayRange | null, periods: DateSelectorPeriodType[]): DateSelectorValue {
  // an empty field opens on the caller's first period (Month for the transactions filter)
  const fallback: DateSelectorPeriodType = periods[0] ?? "day";
  if (!range) return { period: fallback, operator: "between" };
  const months = wholeMonths(range);
  if (months) {
    for (const period of ["year", "half-year", "quarter", "month"] as const) {
      const per = monthsPer[period];
      if (!periods.includes(period) || months.first % per !== 0 || (months.last + 1) % per !== 0) continue;
      const at = (index: number) => ({ year: Math.floor(index / 12), value: period === "year" ? 0 : Math.floor((index % 12) / per) });
      const rangeStart = at(months.first);
      const rangeEnd = at(months.last);
      return {
        period,
        operator: "between",
        rangeStart,
        rangeEnd,
        year: rangeStart.year,
        month: period === "month" ? rangeStart.value : undefined,
        quarter: period === "quarter" ? rangeStart.value : undefined,
        halfYear: period === "half-year" ? rangeStart.value : undefined,
      };
    }
  }
  return { period: fallback, operator: "between", startDate: localDate(range.from), endDate: localDate(range.to) };
}

/**
 * What the field holds while it is open (owner, 2026-12-08: one start and end as state, the picker
 * drawn from it): the period type on show and the two ends, `yyyy-MM-dd`. `to` is null while only the
 * first end is picked; that pick alone means its whole day, month, quarter, half-year or year.
 */
export interface RangeDraft {
  period: DateSelectorPeriodType;
  from: string | null;
  to: string | null;
}

/** The draft a field opens with: the range as it is, on the coarsest tab that shows it exactly. */
export function draftFromRange(range: DayRange | null, periods: DateSelectorPeriodType[]): RangeDraft {
  const fits = selectorFromRange(range, periods).period;
  // days that are not whole months open on the Day tab when the field offers it
  const period = range && !wholeMonths(range) && periods.includes("day") ? "day" : fits;
  return { period, from: range?.from ?? null, to: range?.to ?? null };
}

/** The unit of a period type a day falls in: `value` is the month, quarter or half-year index (0 for a year). */
function unitOf(day: string, period: Exclude<DateSelectorPeriodType, "day">): { year: number; value: number } {
  const index = monthIndex(day);
  return { year: Math.floor(index / 12), value: period === "year" ? 0 : Math.floor((index % 12) / monthsPer[period]) };
}

/** The selector's value for a draft: what the grids mark. */
export function selectorFromDraft(draft: RangeDraft): DateSelectorValue {
  const { period, from, to } = draft;
  if (period === "day") {
    return { period, operator: "between", startDate: from ? localDate(from) : undefined, endDate: to ? localDate(to) : undefined };
  }
  if (!from) return { period, operator: "between" };
  const start = unitOf(from, period);
  return {
    period,
    operator: "between",
    rangeStart: start,
    rangeEnd: to ? unitOf(to, period) : undefined,
    year: start.year,
    month: period === "month" ? start.value : undefined,
    quarter: period === "quarter" ? start.value : undefined,
    halfYear: period === "half-year" ? start.value : undefined,
  };
}

/** The draft after a pick: the selector's value back as two ends, the second still null after one pick. */
export function draftFromSelector(value: DateSelectorValue): RangeDraft {
  const period = value.period;
  if (period === "day") {
    if (!value.startDate) return { period, from: null, to: null };
    const from = localDay(value.startDate);
    const to = value.endDate ? localDay(value.endDate) : null;
    return to && to < from ? { period, from: to, to: from } : { period, from, to };
  }
  const per = monthsPer[period];
  const single = { month: value.month, quarter: value.quarter, "half-year": value.halfYear, year: 0 }[period];
  const start = value.rangeStart ?? (value.year !== undefined && single !== undefined ? { year: value.year, value: single } : undefined);
  if (!start) return { period, from: null, to: null };
  const end = value.rangeEnd;
  const [first, last] = !end || start.year * 100 + start.value <= end.year * 100 + end.value ? [start, end] : [end, start];
  return {
    period,
    from: utcDay(first.year, first.value * per, 1),
    to: last ? utcDay(last.year, (last.value + 1) * per, 0) : null,
  };
}

/** The days a draft means, or null with nothing picked. One end alone is its whole unit. */
export function rangeOfDraft(draft: RangeDraft): DayRange | null {
  const { period, from, to } = draft;
  if (!from) return null;
  if (to) return { from, to };
  if (period === "day") return { from, to: from };
  const index = monthIndex(from);
  return { from, to: utcDay(Math.floor(index / 12), (index % 12) + monthsPer[period], 0) };
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/**
 * The range in words for its button: "November 2026", "Jan – Mar 2026", "2026", "3 – 17 Nov 2026",
 * "17 Nov 2026" for one day. `locale` is an Intl locale (`en-GB`, `id-ID`).
 */
export function rangeLabel(range: DayRange, locale: string): string {
  // Node and browsers space the dash differently (thin or plain): one spelling, so the server's HTML
  // matches the browser's and the page hydrates
  return plainSpaces(rangeWords(range, locale));
}

const plainSpaces = (text: string) => text.replace(/[\u2009\u202f\u00a0]/g, " ");

function rangeWords(range: DayRange, locale: string): string {
  const months = wholeMonths(range);
  if (months && months.first % 12 === 0 && (months.last + 1) % 12 === 0) {
    const years = new Intl.DateTimeFormat(locale, { year: "numeric", timeZone: "UTC" });
    return range.from.slice(0, 4) === range.to.slice(0, 4) ? years.format(utc(range.from)) : years.formatRange(utc(range.from), utc(range.to));
  }
  if (months) {
    if (months.first === months.last) return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(range.from));
    return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).formatRange(utc(range.from), utc(range.to));
  }
  const days = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return range.from === range.to ? days.format(utc(range.from)) : days.formatRange(utc(range.from), utc(range.to));
}

/** Same days in both, or both empty. */
export function sameRange(a: DayRange | null, b: DayRange | null): boolean {
  return a === b || (!!a && !!b && a.from === b.from && a.to === b.to);
}
