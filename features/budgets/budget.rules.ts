// The Budget page's month (docs/02-DESIGN.md §3.16). Pure.

export interface BudgetMonthRow {
  categoryAppId: string;
  /** The month's budget for the category (the latest started wins an overlap, budgetsFor). */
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

/**
 * How a budget bar is painted (owner 2026-12-08, audit 011): up to 100 % the spent part in `primary` over
 * grey; past it, each further 100 % is one band, its fill drawn over the band before it, in the over color
 * (`destructive`) that darkens a step (25 %) each band, so a bar still shows how far over it is while its
 * colors stay one family. 100–200 %: over color on primary; 200–300 %: 25 % darker on the over color; up to
 * 75 % darker; 500–600 % keeps the 400–500 % pair; from 600 % the whole bar is the darkest tint.
 * A shade is -1 for `primary`, 0 for the over color, 1 to 3 for 25 to 75 % darker; `base` null is grey.
 */
export interface BudgetBar {
  base: number | null;
  fill: number;
  /** The fill's width over the base, 0 to 1. */
  width: number;
}

export function budgetBar(spent: number, budget: number): BudgetBar {
  const ratio = budget > 0 ? spent / budget : spent > 0 ? Infinity : 0;
  if (ratio <= 1) return { base: null, fill: -1, width: Math.max(0, ratio) };
  if (ratio >= 6) return { base: 3, fill: 3, width: 1 };
  // the band past 100 %: 1 for 100–200 %, up to 5 for 500–600 %
  const band = Math.ceil(ratio - 1);
  const width = ratio - band;
  const step = Math.min(band, 4);
  return { base: step === 1 ? -1 : step - 2, fill: step - 1, width };
}
