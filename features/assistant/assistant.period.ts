import { calendarDate, toIsoDay } from "@/lib/dates";

// The span a question asks about ("bulan lalu", "minggu ini", "bulan november"). Null is this month, the
// tools' default. For questions only: an entry's day is read by the reader's own rules. Pure.

export interface Period {
  /** `yyyy-MM-dd`, both ends included. */
  from: string;
  to: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "me[iy]|may", "jun", "jul", "agu|aug", "sep", "o[kc]t", "nov", "de[sc]"];
const word = (re: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re})(?![\\p{L}\\p{N}])`, "iu");

export function readPeriod(message: string, today: Date): Period | null {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const d = today.getUTCDate();
  const span = (from: Date, to: Date): Period => ({ from: toIsoDay(from), to: toIsoDay(to) });
  const month = (year: number, number: number) => span(calendarDate(year, number, 1), calendarDate(year, number + 1, 0));
  // weeks run Monday to Sunday
  const monday = d - ((today.getUTCDay() + 6) % 7);
  if (word("bulan (?:lalu|kemarin|kemaren|sebelumnya)|last month").test(message)) return month(y, m - 1);
  if (word("minggu (?:lalu|kemarin|kemaren)|last week").test(message)) return span(calendarDate(y, m, monday - 7), calendarDate(y, m, monday - 1));
  if (word("minggu ini|this week|seminggu ini").test(message)) return span(calendarDate(y, m, monday), today);
  if (word("tahun (?:lalu|kemarin)|last year").test(message)) return span(calendarDate(y - 1, 1, 1), calendarDate(y - 1, 12, 31));
  if (word("tahun ini|this year").test(message)) return span(calendarDate(y, 1, 1), today);
  if (word("kemarin|kemaren|kmrn|yesterday").test(message)) return span(calendarDate(y, m, d - 1), calendarDate(y, m, d - 1));
  if (word("hari ini|today").test(message)) return span(today, today);
  const named = /(?<![\p{L}])(?:bulan|month of|in)\s+(\p{L}{3,})/iu.exec(message)?.[1];
  const number = named ? MONTHS.findIndex((re) => new RegExp(`^(?:${re})`, "i").test(named)) + 1 : 0;
  // a month still to come means last year's
  return number > 0 ? month(number > m ? y - 1 : y, number) : null;
}

/** True when the span is one whole calendar month. */
export const isWholeMonth = ({ from, to }: Period) => from.endsWith("-01") && from.slice(0, 7) === to.slice(0, 7) && new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000).getUTCDate() === 1;
