import type { AttentionItem } from "@/features/dashboard/client";

// Pure: the notifications page's categories (owner 2026-12-09). Each category lists its latest items, at
// most NOTIFICATION_LIMIT; the nav says how many each holds. System is the Admin's notice about saves and
// the spreadsheets, shown only to Admins.

export const notificationCategories = ["all", "bills", "cards", "services", "dates", "budgets", "system"] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

/** Items a category lists; the rest is one line, "3 more". */
export const NOTIFICATION_LIMIT = 20;

export function categoryOf(item: AttentionItem): Exclude<NotificationCategory, "all" | "system"> {
  return item.kind === "bill" ? "bills" : item.kind === "card" ? "cards" : item.kind === "service" ? "services" : item.kind === "date" ? "dates" : "budgets";
}

/** The items of one category, in the order given (worst first), and how many each category holds. */
export function inCategory(items: AttentionItem[], category: NotificationCategory): AttentionItem[] {
  if (category === "all") return items;
  if (category === "system") return [];
  return items.filter((item) => categoryOf(item) === category);
}

export function categoryCounts(items: AttentionItem[], system: boolean): Record<NotificationCategory, number> {
  const counts: Record<NotificationCategory, number> = { all: items.length + (system ? 1 : 0), bills: 0, cards: 0, services: 0, dates: 0, budgets: 0, system: system ? 1 : 0 };
  for (const item of items) counts[categoryOf(item)]++;
  return counts;
}

/** The categories the nav shows: All, then those with something in them; System only for its reader. */
export function visibleCategories(counts: Record<NotificationCategory, number>): NotificationCategory[] {
  return notificationCategories.filter((c) => c === "all" || counts[c] > 0);
}
