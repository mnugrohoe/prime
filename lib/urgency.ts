// One urgency language for every plan page (docs/23-REDESIGN.md stage 5): a day is overdue, today, this
// week or later, counted from the reader's own today. Pure; days are `yyyy-MM-dd`.

export const urgencies = ["overdue", "today", "week", "later"] as const;
export type Urgency = (typeof urgencies)[number];

/** Days up to and including this many ahead count as "this week". */
export const WEEK_DAYS = 7;

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Where a day sits against today; a thing with no day is null. */
export function urgencyOf(day: string | null, today: string): Urgency | null {
  if (!day) return null;
  const days = daysBetween(today, day);
  return days < 0 ? "overdue" : days === 0 ? "today" : days <= WEEK_DAYS ? "week" : "later";
}
