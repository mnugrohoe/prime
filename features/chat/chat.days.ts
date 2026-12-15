// Days and times in the member's own time zone, so the server and the browser print the same text (no
// hydration mismatch) and "today" means the member's today. Pure; used by the log and the date jump.

/** `yyyy-MM-dd` of an instant in a time zone. */
export function dayKey(iso: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(typeof iso === "string" ? new Date(iso) : iso);
}

/** `HH:mm` of an instant in a time zone. */
export function timeLabel(iso: string, timeZone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** The calendar day written out for a separator, for example "15 Dec 2026". */
export function dayLabel(day: string, locale: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** The day before a `yyyy-MM-dd`. */
export function previousDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** The instant a calendar day starts in a time zone. */
export function startOfDay(day: string, timeZone: string): Date {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(new Date(guess))
    .reduce<Record<string, number>>((all, p) => (p.type === "literal" ? all : { ...all, [p.type]: Number(p.value) }), {});
  const seen = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
  // `seen` is the zone's wall clock at `guess`; the gap is the offset (one more pass settles a day with a clock change)
  const first = guess - (seen - guess);
  const again = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(new Date(first))
    .reduce<Record<string, number>>((all, p) => (p.type === "literal" ? all : { ...all, [p.type]: Number(p.value) }), {});
  const wall = Date.UTC(again.year!, again.month! - 1, again.day!, again.hour!, again.minute!, again.second!);
  return new Date(first - (wall - guess));
}
