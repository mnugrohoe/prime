import { dayText } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import type { RuleStanding } from "./maintenance.overview";

/** "in 12 days · 640 km left (25 Dec 2026)", or how far past. `locale` is an Intl locale (intlLocales). */
export function dueText({ due, next }: Pick<RuleStanding, "due" | "next">, t: Messages["maintenance"], locale: string): string {
  const parts: string[] = [];
  if (due.days !== null) parts.push(due.days < 0 ? t.daysPast.replace("{n}", String(-due.days)) : t.inDays.replace("{n}", String(due.days)));
  if (due.km !== null) parts.push(due.km <= 0 ? t.kmPast.replace("{n}", String(-due.km)) : t.inKm.replace("{n}", String(due.km)));
  if (parts.length === 0) return t.noService;
  return next.date ? `${parts.join(" · ")} (${dayText(next.date, locale)})` : parts.join(" · ");
}
