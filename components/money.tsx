import { cn } from "cn";
import { moneyParts, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";

// Amounts on screen (DESIGN.md §3 Money): the sign is always written, so the meaning never depends on
// color. Income green, expense rose, transfers muted, plain balances in the text color. Sen and cents are
// drawn small and raised, as banking apps do (owner, 2026-12-08); the decimal sign stays for screen
// readers, so `Rp 117.276²⁴` is read as 117.276,24.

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
  const p = moneyParts(amount, currency, format);
  const sign = p.sign || (signed && amount > 0 ? "+" : "");
  return (
    <span className={cn("tabular-nums whitespace-nowrap", toneClass[tone], className)}>
      {sign}
      {p.symbol}
      {p.whole}
      {p.fraction !== null && (
        <>
          <span className="sr-only">{p.mark}</span>
          <sup className="ml-px text-[0.65em]">{p.fraction}</sup>
        </>
      )}
    </span>
  );
}
