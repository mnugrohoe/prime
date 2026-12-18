import { cn } from "cn";
import { budgetBar, overColor } from "./budget.rules";

// One budget bar, on the Budget page and on Home's spending (owner 2026-12-09: the two looked different):
// the fill is what was spent against the category's own budget; over it the whole bar is the over color,
// deeper the further over (budgetBar, owner 2026-12-18), with a mark where the budget ended; this month's
// pace is a mark while the budget is not used up.

export function BudgetMeter({
  spent,
  budget,
  pace,
  label,
  valueText,
  className,
}: {
  spent: number;
  budget: number;
  /** Today's share of the month, 0 to 1; null outside the running month. */
  pace: number | null;
  label: string;
  valueText: string;
  className?: string;
}) {
  const bar = budgetBar(spent, budget);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={budget}
      aria-valuenow={Math.min(spent, budget)}
      aria-valuetext={valueText}
      className={cn("relative h-2 overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn("h-full rounded-full", !bar.over && "bg-primary")}
        style={{ width: `${bar.width * 100}%`, background: bar.over ? overColor(bar.depth) : undefined }}
      />
      {/* where the budget ended, on an over bar */}
      {bar.mark !== null && (
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-background/80" style={{ left: `calc(${bar.mark * 100}% - 1px)` }} />
      )}
      {/* the month's pace means something only before the budget is used up */}
      {pace !== null && !bar.over && (
        <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/70" style={{ left: `calc(${pace * 100}% - 1px)` }} />
      )}
    </div>
  );
}
