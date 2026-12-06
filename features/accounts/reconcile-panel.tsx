"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AmountInput } from "@/components/amount-input";
import { DateRangeField } from "@/components/date-range-field";
import { describedBy, Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { addAdjustment } from "./reconcile.actions";
import { adjustmentFor } from "./reconcile.rules";

// The real balance and the one button of reconcile (R1.8). The difference updates while typing; the
// server sums again before it writes.

export function ReconcilePanel({
  accountAppId,
  currency,
  to,
  toLabel,
  after,
  format,
  t,
  common,
  errors,
}: {
  accountAppId: string;
  currency: Currency;
  /** `yyyy-MM-dd` */
  to: string;
  /** `to` as the user reads it. */
  toLabel: string;
  after: number;
  format: NumberFormat;
  t: Messages["accounts"]["reconcile"];
  common: Messages["common"];
  errors: Messages["errors"];
}) {
  const router = useRouter();
  const [real, setReal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const adjustment = real === null ? null : adjustmentFor(after, real, currency);
  const money = (amount: number) => formatMoney(amount, currency, format);

  function save() {
    if (real === null || !adjustment) return;
    setError(null);
    startSaving(async () => {
      const result = await addAdjustment({ accountAppId, to, realBalance: real });
      if (!result.ok) {
        const reason = (result.error.details?.fields as Record<string, string[]> | undefined)?.realBalance?.[0];
        const category = String(result.error.details?.category ?? adjustment.category);
        setError(
          reason === "equal"
            ? t.errors.equal
            : reason === "category"
              ? t.errors.category.replace("{name}", category)
              : (errors[result.error.code as keyof typeof errors] ?? errors.STORAGE),
        );
        return;
      }
      toast.add({ title: t.added, type: "success" });
      setReal(null);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Field id="reconcile-real" label={t.real.replace("{date}", toLabel)} hint={t.realHint} error={error ?? undefined}>
        <AmountInput
          id="reconcile-real"
          value={real}
          onValueChange={(value) => {
            setReal(value);
            setError(null);
          }}
          currency={currency}
          format={format}
          allowNegative
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          calculator={common.calculator}
          {...describedBy("reconcile-real", error ?? undefined, t.realHint)}
        />
      </Field>
      {real !== null && (
        <p role="status" className="text-sm tabular-nums">
          {adjustment ? (
            <>
              {t.difference}{" "}
              <span className="font-semibold">
                {adjustment.difference > 0 ? "+" : "−"}
                {money(adjustment.amount)}
              </span>
            </>
          ) : (
            t.matches
          )}
        </p>
      )}
      {adjustment && (
        <Button onClick={save} disabled={saving} className="self-start">
          {(adjustment.difference > 0 ? t.addIn : t.addOut).replace("{amount}", money(adjustment.amount))}
        </Button>
      )}
    </div>
  );
}

/** The date range. Applying a new one loads it; the picker always gives a first day before the last. */
export function ReconcileRange({
  from,
  to,
  path,
  locale,
  maxYear,
  t,
  common,
}: {
  from: string;
  to: string;
  path: string;
  /** Intl locale. */
  locale: string;
  maxYear: number;
  t: Messages["accounts"]["reconcile"];
  common: Messages["common"];
}) {
  const router = useRouter();
  const [pending, startNavigation] = useTransition();

  return (
    <div className="flex flex-wrap items-end gap-3" aria-busy={pending}>
      <Field id="reconcile-dates" label={t.dates} className="w-full sm:w-72">
        <DateRangeField
          id="reconcile-dates"
          value={{ from, to }}
          onChange={(range) => range && startNavigation(() => router.push(`${path}?from=${range.from}&to=${range.to}`))}
          locale={locale}
          text={common.dateRange}
          cancelText={common.cancel}
          maxYear={maxYear}
        />
      </Field>
      {pending && <p className="pb-2 text-sm text-muted-foreground">{common.loading}</p>}
    </div>
  );
}
