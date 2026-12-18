// Calendar dates (R1.1). A row's `date` is a day, not a moment: it is stored as 00:00 UTC of that
// day, so it reads the same in every time zone. "Today" depends on the user's time zone.
// Pure, no server code.

/** 00:00 UTC of the given day. `month` is 1 to 12. */
export function calendarDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

/** The same day at 00:00 UTC, dropping any time of day. */
export function toCalendarDate(date: Date): Date {
  return calendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** True when the value is a date at exactly 00:00 UTC. */
export function isCalendarDate(date: Date): boolean {
  return !Number.isNaN(date.getTime()) && date.getTime() === toCalendarDate(date).getTime();
}

/** The household's time zone: the day the ledger, the jobs and the reminders count from. */
export const HOUSEHOLD_TIME_ZONE = "Asia/Jakarta";

/** Today in the given time zone, as a calendar date. */
export function todayIn(timeZone: string, now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return calendarDate(part("year"), part("month"), part("day"));
}

/** `dd/MM/yyyy` (Q47): what a date field takes and shows. To show a date in text use dayText. */
export function formatDate(date: Date): string {
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getUTCFullYear()}`;
}

/**
 * A day in words in the reader's language, for text (owner 2026-12-18, audit re-check: three date styles
 * on one screen): "25 Dec 2026", "25 Des 2026", "2026年12月25日". `locale` is an Intl locale
 * (intlLocales); a value is a calendar date or `yyyy-MM-dd`. Date fields keep dd/MM/yyyy (formatDate).
 */
export function dayText(value: Date | string, locale: string): string {
  const date = typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

/** A moment in words with its time, in the given time zone: "17 Dec 2026, 14:05". */
export function momentText(value: Date | string, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** `yyyy-MM-dd`, the value of an `<input type="date">`. */
export function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A calendar date from `yyyy-MM-dd` or `dd/MM/yyyy`, or null when it is not a real day. */
export function parseDay(text: string): Date | null {
  const value = text.trim();
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const local = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const [y, m, d] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : local
      ? [Number(local[3]), Number(local[2]), Number(local[1])]
      : [NaN, NaN, NaN];
  if (!Number.isInteger(y)) return null;
  const date = calendarDate(y, m, d);
  // rejects 31/02 and the like, which Date would roll into March
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}

/** First day of the month of `date`, and the first day of the next month (exclusive end). */
export function monthRange(date: Date): { start: Date; end: Date } {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  return { start: calendarDate(y, m, 1), end: calendarDate(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) };
}

/** `yyyy-MM` when the text is a real month between 2000 and 2100 (an address's `?month=`), else null. */
export function parseMonthKey(text: string | undefined): string | null {
  if (!text || !/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return null;
  const year = Number(text.slice(0, 4));
  return year >= 2000 && year <= 2100 ? text : null;
}
