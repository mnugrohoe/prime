import { Fragment } from "react";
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

/** One run of text, or the sen of an amount in it. */
export type SenPart = { text: string } | { sen: string; mark: string };

/**
 * Splits a text that holds formatted amounts (`Rp 117.276,24 of Rp 3.000.000`) so the sen can be drawn
 * small and raised like `<Money>` does (owner 2026-12-15: every amount, not only the ones `<Money>` draws).
 * The number format says which mark is the decimal sign; thousands marks never match because the sen are
 * exactly two digits after the decimal sign and no digit follows.
 */
export function splitSen(text: string, format: NumberFormat): SenPart[] {
  const mark = format === "id" ? "," : ".";
  const re = new RegExp(`(?<=\\d)${mark === "." ? "\\." : mark}(\\d{2})(?!\\d)`, "g");
  const parts: SenPart[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ sen: m[1]!, mark });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** A text with amounts in it, their sen drawn small and raised. For a sentence built from a template. */
export function SenText({ children, format }: { children: string; format: NumberFormat }) {
  return (
    <>
      {splitSen(children, format).map((part, i) =>
        "text" in part ? (
          <Fragment key={i}>{part.text}</Fragment>
        ) : (
          <Fragment key={i}>
            <span className="sr-only">{part.mark}</span>
            <sup className="ml-px text-[0.65em]">{part.sen}</sup>
          </Fragment>
        ),
      )}
    </>
  );
}
