import type { ImportantDate } from "@/features/important-dates";
import { nextOccurrence } from "@/features/important-dates";
import { reminderOffsets } from "@/features/reminders";
import { toIsoDay } from "@/lib/dates";
import type { DateDue } from "./dashboard.rules";

/** The dates that name this member and are within their reminder days. */
export function dateDues(dates: ImportantDate[], userId: string, today: Date): DateDue[] {
  return dates.flatMap((date) => {
    const next = date.active && date.userIds.includes(userId) ? nextOccurrence(date, today) : null;
    if (!next) return [];
    const days = Math.round((next.getTime() - today.getTime()) / 86_400_000);
    return days <= reminderOffsets(date.remindSchedule)[0]! ? [{ dateAppId: date.appId, name: date.title, due: toIsoDay(next), days }] : [];
  });
}
