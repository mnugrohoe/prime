import { dayText } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import type { RuleStanding } from "./maintenance.overview";

/**
 * "in 12 days · 640 km left (25 Dec 2026)", or how far past. A service is due at whichever comes first,
 * so once one measure is past only the past one is said ("5.720 km past", not "in 24 days · 5.720 km past";
 * audit 2026-12-18, docs/23-REDESIGN.md §2.5). `locale` is an Intl locale (intlLocales).
 */
export function dueText({ due, next }: Pick<RuleStanding, "due" | "next">, t: Messages["maintenance"], locale: string): string {
  const n = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  const daysPast = due.days !== null && due.days < 0;
  const kmPast = due.km !== null && due.km <= 0;
  const parts: string[] = [];
  if (due.days !== null && (daysPast || !kmPast)) parts.push(daysPast ? t.daysPast.replace("{n}", n(-due.days)) : t.inDays.replace("{n}", n(due.days)));
  if (due.km !== null && (kmPast || !daysPast)) parts.push(kmPast ? t.kmPast.replace("{n}", n(-due.km)) : t.inKm.replace("{n}", n(due.km)));
  if (parts.length === 0) return t.noService;
  return next.date && !kmPast ? `${parts.join(" · ")} (${dayText(next.date, locale)})` : parts.join(" · ");
}
