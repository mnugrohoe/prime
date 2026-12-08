// The Budget page's month (docs/02-DESIGN.md §3.16). Pure.

export interface BudgetMonthRow {
  categoryAppId: string;
  /** The month's budgets for the category, added up. */
  budget: number;
  /** IDR spent in the category, and in its subcategories when it is a group (owner, 2026-12-07). */
  spent: number;
}

/** One row per budgeted category, the most used first (over budget at the top). */
export function budgetMonth(
  budgets: Map<string, number>,
  spent: Map<string, number>,
  parentOf: (categoryAppId: string) => string | null,
): BudgetMonthRow[] {
  return [...budgets]
    .map(([categoryAppId, budget]) => {
      let sum = spent.get(categoryAppId) ?? 0;
      for (const [id, value] of spent) if (parentOf(id) === categoryAppId) sum += value;
      return { categoryAppId, budget, spent: sum };
    })
    .sort((a, b) => b.spent / b.budget - a.spent / a.budget || b.budget - a.budget || a.categoryAppId.localeCompare(b.categoryAppId));
}

/** `yyyy-MM` from the address, or null when it is not one. */
export function parseMonth(text: string | undefined): { year: number; month: number } | null {
  const match = text?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

/** The month before or after, as `yyyy-MM`. */
export function shiftMonthKey(key: string, by: number): string {
  const [year, month] = key.split("-").map(Number) as [number, number];
  const n = year * 12 + (month - 1) + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
}
