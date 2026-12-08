"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AmountInput } from "@/components/amount-input";
import { DateRangeField } from "@/components/date-range-field";
import { describedBy, Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { formatDate, parseDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { addAdjustment } from "./reconcile.actions";
import { adjustmentFor } from "./reconcile.rules";
import { useReconcile } from "./reconcile-state";

// The parts of Reconcile (R1.8) that change on the page: the range, Prime's sums, and the real balance
// with its one button. All of them read the page's state (reconcile-state.tsx); none keeps a copy.

type ReconcileText = Messages["accounts"]["reconcile"];

/** The range. Applying one changes the page's range at once: the sums and the list follow it. */
export function ReconcileRange({
  locale,
  maxYear,
  t,
  common,
}: {
  /** Intl locale. */
  locale: string;
  maxYear: number;
  t: ReconcileText;
  common: Messages["common"];
}) {
  const { range, setRange } = useReconcile();
  return (
    <Field id="reconcile-dates" label={t.dates} className="w-full">
      <DateRangeField
        id="reconcile-dates"
        value={range}
        onChange={(next) => next && setRange(next)}
        locale={locale}
        text={common.dateRange}
        cancelText={common.cancel}
        maxYear={maxYear}
      />
    </Field>
  );
}

/** Prime's numbers for the range. While a new range loads, the last numbers stay, dimmed. */
export function ReconcileSummary({
  format,
  t,
  common,
  errors,
}: {
  format: NumberFormat;
  t: ReconcileText;
  common: Messages["common"];
  errors: Messages["errors"];
}) {
  const { range, sums, currency, loadingSums, sumsFailed } = useReconcile();
  const money = (amount: number) => formatMoney(amount, currency, format);
  const lines = [
    { label: t.before.replace("{date}", formatDate(parseDay(range.from)!)), value: money(sums.before) },
    { label: t.moneyIn, value: money(sums.moneyIn) },
    { label: t.moneyOut, value: money(sums.moneyOut) },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.summary}</CardTitle>
      </CardHeader>
      <CardContent aria-busy={loadingSums}>
        <dl className={`flex flex-col gap-2 text-sm transition-opacity ${loadingSums ? "opacity-60" : ""}`}>
          {lines.map((line) => (
            <div key={line.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">{line.label}</dt>
              <dd className="tabular-nums">{line.value}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t pt-2">
            <dt className="font-medium">{t.after.replace("{date}", formatDate(parseDay(range.to)!))}</dt>
            <dd className="font-heading text-lg font-semibold tabular-nums">{money(sums.after)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          {loadingSums ? common.loading : t.entries.replace("{count}", String(sums.count))}
        </p>
        {sumsFailed && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errors.STORAGE}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * The real balance and the one button. The typed balance is the page's state, so it stays through a new
 * range, a save or a change in the list; the difference is worked out again from the sums of the moment.
 * The server sums again before it writes.
 */
export function ReconcilePanel({
  format,
  t,
  common,
  errors,
}: {
  format: NumberFormat;
  t: ReconcileText;
  common: Messages["common"];
  errors: Messages["errors"];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { accountAppId, currency, range, sums, loadingSums, real, setReal } = useReconcile();
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  // no button while the sums belong to another range: the difference would be against the wrong day
  const adjustment = real === null || loadingSums ? null : adjustmentFor(sums.after, real, currency);
  const money = (amount: number) => formatMoney(amount, currency, format);
  const toLabel = formatDate(parseDay(range.to)!);

  function save() {
    if (real === null || !adjustment) return;
    setError(null);
    startSaving(async () => {
      const result = await addAdjustment({ accountAppId, to: range.to, realBalance: real });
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
      // the list and the sums read again; the typed balance stays, and now matches
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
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
        {real !== null && !loadingSums && (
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
      </CardContent>
    </Card>
  );
}
