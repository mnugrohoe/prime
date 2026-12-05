import { cn } from "cn";
import { formatMoney, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";

// Amounts on screen (DESIGN.md §3 Money): the sign is always written, so the meaning never depends on
// color. Income green, expense rose, transfers muted, plain balances in the text color.

export type MoneyTone = "income" | "expense" | "transfer" | "plain";

const toneClass: Record<MoneyTone, string> = {
  income: "text-income",
  expense: "text-expense",
  transfer: "text-muted-foreground",
  plain: "",
};

export function Money({
  amount,
  currency,
  format,
  tone = "plain",
  signed = false,
  className,
}: {
  amount: number;
  currency: Currency;
  format: NumberFormat;
  tone?: MoneyTone;
  /** Writes `+` before positive amounts too. */
  signed?: boolean;
  className?: string;
}) {
  const text = formatMoney(amount, currency, format);
  return (
    <span className={cn("tabular-nums whitespace-nowrap", toneClass[tone], className)}>
      {signed && amount > 0 ? `+${text}` : text}
    </span>
  );
}
