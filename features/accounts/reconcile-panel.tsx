"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AmountInput } from "@/components/amount-input";
import { DateRangeField } from "@/components/date-range-field";
import { describedBy, Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InfoTip } from "@/components/info-tip";
import { toast } from "@/components/ui/toast";
import { parseDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { addAdjustment } from "./reconcile.actions";
import { adjustmentFor } from "./reconcile.rules";
import { useReconcile } from "./reconcile-state";
import { useDayText } from "@/components/day-text";

// The part of Reconcile (R1.8) that changes on the page: the period, the statement balance with its one
// button, and the book balance. It reads the page's state (reconcile-state.tsx) and keeps no copy.

type ReconcileText = Messages["accounts"]["reconcile"];

/**
 * Reconcile in one row (owner 2026-12-08, audit 011): the statement period, the statement balance typed in,
 * and the book balance Prime works out, side by side on a computer, stacked on a phone. Under them the
 * unreconciled difference and the one button that posts the adjustment. The book balance's breakdown
 * (opening balance, inflows, outflows) waits in its info tip. The typed balance is the page's state, so it
 * stays through a new range or a save; the server sums again before it writes.
 */
export function ReconcileBar({
  locale,
  maxYear,
  format,
  t,
  common,
  errors,
}: {
  /** Intl locale. */
  locale: string;
  maxYear: number;
  format: NumberFormat;
  t: ReconcileText;
  common: Messages["common"];
  errors: Messages["errors"];
}) {
  const writeDay = useDayText();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { accountAppId, currency, range, setRange, sums, loadingSums, sumsFailed, real, setReal } = useReconcile();
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  // no button while the sums belong to another range: the difference would be against the wrong day
  const adjustment = real === null || loadingSums ? null : adjustmentFor(sums.after, real);
  const money = (amount: number) => formatMoney(amount, currency, format);
  const toLabel = writeDay(parseDay(range.to)!);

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

  const breakdown = (
    <dl className="flex flex-col gap-1.5 text-sm">
      {[
        { label: t.before.replace("{date}", writeDay(parseDay(range.from)!)), value: money(sums.before) },
        { label: t.moneyIn, value: money(sums.moneyIn) },
        { label: t.moneyOut, value: money(sums.moneyOut) },
        { label: t.after.replace("{date}", toLabel), value: money(sums.after) },
      ].map((line) => (
        <div key={line.label} className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">{line.label}</dt>
          <dd className="tabular-nums">{line.value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-3 md:items-start">
          <Field id="reconcile-dates" label={t.dates}>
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
          <Field id="reconcile-real" label={t.real} error={error ?? undefined}>
            <AmountInput
              id="reconcile-real"
              aria-label={t.real}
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
              {...describedBy("reconcile-real", error ?? undefined)}
            />
          </Field>
          <div className="flex flex-col gap-2" aria-busy={loadingSums}>
            <span className="flex items-center gap-1 text-sm font-medium">
              {t.summary}
              <InfoTip label={common.aboutTip.replace("{title}", t.summary)}>{breakdown}</InfoTip>
            </span>
            <span className={`flex h-9 items-center font-heading text-lg font-semibold tabular-nums transition-opacity ${loadingSums ? "opacity-60" : ""}`}>
              {money(sums.after)}
            </span>
          </div>
        </div>
        {sumsFailed && (
          <p role="alert" className="text-sm text-destructive">
            {errors.STORAGE}
          </p>
        )}
        {/* the third part of the comparison is always there: a hint until the statement's balance is typed */}
        {real === null && !loadingSums && (
          <p className="border-t pt-3 text-sm text-muted-foreground">{t.waiting}</p>
        )}
        {real !== null && !loadingSums && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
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
            {adjustment && (
              <Button onClick={save} disabled={saving}>
                {(adjustment.difference > 0 ? t.addIn : t.addOut).replace("{amount}", money(adjustment.amount))}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
