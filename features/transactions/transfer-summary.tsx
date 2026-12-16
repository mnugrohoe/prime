"use client";

import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { cn } from "cn";
import type { Currency } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";
import { type CurrencyOf, type FeeLine, type MoneyLine, type TransferCheck } from "./transfer-parts";

/** "Implied rate 16.200 (current rate 16.180)" for a transfer between IDR and another currency. */
/**
 * The transfer's receipt, at the end of the form just before Save (owner 2026-12-06): total out, total
 * in, the fees and what leaves the accounts with them, then whether out and in balance, while typing.
 * Shown when there is something to add up: several lines, two currencies or a fee.
 */
export function TransferSummary({
  from,
  to,
  fees,
  check,
  showAll,
  currencyOf,
  serverError,
  lookups,
  text,
}: {
  from: MoneyLine[];
  to: MoneyLine[];
  fees: FeeLine[];
  check: TransferCheck;
  showAll: boolean;
  currencyOf: CurrencyOf;
  serverError: (field: string) => string | undefined;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t } = text;
  const money = (amount: number) => formatMoney(amount, check.currency, lookups.format);
  const reason = check.issues.transfer;
  // the status line already says by how much out and in differ; only what it does not say shows below
  const currencies = reason === "currencies" && (showAll || check.live.has("transfer")) ? t.errors.currencies : undefined;
  const problems = [currencies ?? serverError("to"), serverError("toAccountAppId")].filter(Boolean);
  if (check.mirrored && fees.length === 0) return problems.length ? <p role="alert" className="text-xs text-destructive">{problems.join(" ")}</p> : null;

  // the row with the fees is the receipt's total: a rule above it and medium weight
  const row = (label: string, value: string, total = false) => (
    <div className={cn("col-span-2 grid grid-cols-subgrid", total && "mt-1 border-t pt-2 font-medium")}>
      <dt className={cn(!total && "text-muted-foreground")}>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
  return (
    <>
      <section
        aria-label={t.totalsLabel}
        // Save moves the focus here when the totals are what is wrong (no single field is)
        tabIndex={-1}
        data-problem={reason ? true : undefined}
        className={cn(
          "flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
          reason && "border-destructive",
        )}
      >
        <h3 className="text-xs font-medium text-muted-foreground">{t.totalsLabel}</h3>
        {check.oneCurrency && (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
            {row(t.totalOut, money(check.outTotal))}
            {row(t.totalIn, money(check.inTotal))}
            {fees.length > 0 && row(t.totalFees, money(check.feeTotal))}
            {fees.length > 0 && row(t.totalWithFees, money(check.outTotal + check.feeTotal), true)}
          </dl>
        )}
        <p
          role="status"
          className={cn(
            "flex items-center gap-1.5 text-xs [&_svg]:size-4 [&_svg]:shrink-0",
            check.balance === "match" && "text-primary",
            (check.balance === "more" || check.balance === "less") && "text-destructive",
            (check.balance === "incomplete" || check.balance === "rate") && "text-muted-foreground",
          )}
        >
          {check.balance === "match" && (
            <>
              <CircleCheckIcon aria-hidden /> {t.totalsMatch}
            </>
          )}
          {check.balance === "more" && (
            <>
              <CircleAlertIcon aria-hidden /> {t.totalsMore.replace("{amount}", money(check.inTotal - check.outTotal))}
            </>
          )}
          {check.balance === "less" && (
            <>
              <CircleAlertIcon aria-hidden /> {t.totalsLess.replace("{amount}", money(check.outTotal - check.inTotal))}
            </>
          )}
          {check.balance === "incomplete" && t.totalsIncomplete}
          {check.balance === "rate" && t.totalsRate}
        </p>
        {check.balance === "rate" && from.length === 1 && to.length === 1 && (
          <RateHint
            from={currencyOf(from[0]!.accountAppId) ?? "IDR"}
            to={currencyOf(to[0]!.accountAppId) ?? "IDR"}
            out={from[0]!.amount}
            into={to[0]!.amount}
            lookups={lookups}
            t={t}
          />
        )}
      </section>
      {problems.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          {problems.join(" ")}
        </p>
      )}
    </>
  );
}

export function RateHint({
  from,
  to,
  out,
  into,
  lookups,
  t,
}: {
  from: Currency;
  to: Currency;
  out: number | null;
  into: number | null;
  lookups: Lookups;
  t: TransactionsText["t"];
}) {
  if (!out || !into || (from !== "IDR" && to !== "IDR")) return null;
  const foreign = from === "IDR" ? to : from;
  const implied = from === "IDR" ? out / into : into / out;
  const current = lookups.rates[foreign];
  return (
    <p className="text-xs text-muted-foreground tabular-nums">
      {t.impliedRate.replace("{rate}", formatMoney(implied, "IDR", lookups.format))}
      {current ? ` (${t.currentRate.replace("{rate}", formatMoney(current, "IDR", lookups.format))})` : ""}
    </p>
  );
}
