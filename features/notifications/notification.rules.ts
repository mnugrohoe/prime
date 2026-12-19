import type { AttentionItem } from "@/features/dashboard/client";
import { dueGroup } from "@/features/dashboard/dashboard.rules";

// Pure: the notifications page's categories (owner 2026-12-09). Each category lists its latest items, at
// most NOTIFICATION_LIMIT; the nav says how many each holds. System is the Admin's notice about saves and
// the spreadsheets, shown only to Admins.

export const notificationCategories = ["all", "bills", "cards", "services", "dates", "todos", "budgets", "system"] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

/** Items a category lists; the rest is one line, "3 more". */
export const NOTIFICATION_LIMIT = 20;

export function categoryOf(item: AttentionItem): Exclude<NotificationCategory, "all" | "system"> {
  return item.kind === "bill" ? "bills" : item.kind === "card" ? "cards" : item.kind === "service" ? "services" : item.kind === "date" ? "dates" : item.kind === "todo" ? "todos" : "budgets";
}

/** The items of one category, in the order given (worst first), and how many each category holds. */
export function inCategory(items: AttentionItem[], category: NotificationCategory): AttentionItem[] {
  if (category === "all") return items;
  if (category === "system") return [];
  return items.filter((item) => categoryOf(item) === category);
}

export function categoryCounts(items: AttentionItem[], system: boolean): Record<NotificationCategory, number> {
  const counts: Record<NotificationCategory, number> = { all: items.length + (system ? 1 : 0), bills: 0, cards: 0, services: 0, dates: 0, todos: 0, budgets: 0, system: system ? 1 : 0 };
  for (const item of items) counts[categoryOf(item)]++;
  return counts;
}

/** The categories the nav shows: All, then those with something in them; System only for its reader. */
export function visibleCategories(counts: Record<NotificationCategory, number>): NotificationCategory[] {
  return notificationCategories.filter((c) => c === "all" || counts[c] > 0);
}

export type NotificationGroup = ReturnType<typeof dueGroup>;
const groupOrder: NotificationGroup[] = ["overdue", "today", "week", "later", "budgets"];

/** How far a budget is spent, 1 at its budget (Infinity with no budget and some spending). */
export function overShare(spent: number, budget: number): number {
  return budget > 0 ? spent / budget : spent > 0 ? Infinity : 0;
}

/**
 * The notifications page's sections (owner 2026-12-18, the page reworked): Overdue, Today, This week, then
 * Budgets, each with its items; budgets furthest over first. Empty sections are left out.
 */
export function notificationGroups(items: AttentionItem[]): { group: NotificationGroup; items: AttentionItem[] }[] {
  return groupOrder
    .map((group) => {
      const inGroup = items.filter((item) => dueGroup(item) === group);
      if (group === "budgets") {
        inGroup.sort((a, b) => (b.kind === "budget" ? overShare(b.spent, b.budget) : 0) - (a.kind === "budget" ? overShare(a.spent, a.budget) : 0));
      }
      return { group, items: inGroup };
    })
    .filter((section) => section.items.length > 0);
}
