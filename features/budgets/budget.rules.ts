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
 * How a budget bar is painted (owner 2026-12-18, replacing the bands of audit 011): up to 100 % the spent
 * part in `primary` over grey. Over budget the whole bar is one color, the over color (`destructive`), deeper
 * the further over it is: `depth` runs from 0 just past 100 % to 1 at 500 % and beyond, and a thin mark shows
 * where the budget ended (at 1/ratio of the bar), so 103 % and 436 % no longer look alike or half teal.
 */
export interface BudgetBar {
  over: boolean;
  /** The fill's width, 0 to 1 (1 when over). */
  width: number;
  /** How deep the over color is, 0 to 1; 0 while within budget. */
  depth: number;
  /** Where the budget ended along an over bar, 0 to 1; null within budget or with no budget. */
  mark: number | null;
}

/** The spent share at which an over bar is at its deepest. */
export const DEEPEST = 5;

export function budgetBar(spent: number, budget: number): BudgetBar {
  const ratio = budget > 0 ? spent / budget : spent > 0 ? Infinity : 0;
  if (ratio <= 1) return { over: false, width: Math.max(0, ratio), depth: 0, mark: null };
  const depth = Math.min(1, (ratio - 1) / (DEEPEST - 1));
  return { over: true, width: 1, depth, mark: Number.isFinite(ratio) ? 1 / ratio : null };
}

/** The over color at a depth 0 to 1 (budgetBar): `destructive`, up to 55 % darker. */
export function overColor(depth: number): string {
  const dark = Math.round(Math.min(1, Math.max(0, depth)) * 55);
  return dark === 0 ? "var(--destructive)" : `color-mix(in oklch, var(--destructive), black ${dark}%)`;
}

/**
 * Budget lines in the two lists of the Budget page (redesign stage 4, audit: lines that ended in 2025 sat among
 * today's): those that still set a budget in the running month or later, and those whose end month is before it,
 * newest end first. `monthKey` is yyyy-MM; a line's start and end are yyyy-MM-dd.
 */
export function splitLines<L extends { start: string; end: string | null }>(lines: readonly L[], monthKey: string): { current: L[]; ended: L[] } {
  const current: L[] = [];
  const ended: L[] = [];
  for (const line of lines) (line.end !== null && line.end.slice(0, 7) < monthKey ? ended : current).push(line);
  ended.sort((a, b) => (b.end ?? "").localeCompare(a.end ?? ""));
  return { current, ended };
}
