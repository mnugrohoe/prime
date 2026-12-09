import { cn } from "cn";
import { budgetBar } from "./budget.rules";

// One budget bar, on the Budget page and on Home's spending (owner 2026-12-09: the two looked different):
// the fill is what was spent against the category's own budget; past it the bar darkens a step each band
// (budgetBar), and this month's pace is a mark while the budget is not used up.

/** The paint of a budget bar's shade (budgetBar): primary, the over color, or it 25 to 75 % darker. */
function shade(step: number): string {
  if (step < 0) return "var(--primary)";
  if (step === 0) return "var(--destructive)";
  return `color-mix(in oklch, var(--destructive), black ${step * 25}%)`;
}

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
  const over = spent > budget;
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
      style={bar.base === null ? undefined : { background: shade(bar.base) }}
    >
      <div className="h-full rounded-full" style={{ width: `${bar.width * 100}%`, background: shade(bar.fill) }} />
      {/* the month's pace means something only before the budget is used up */}
      {pace !== null && !over && (
        <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/70" style={{ left: `calc(${pace * 100}% - 1px)` }} />
      )}
    </div>
  );
}

