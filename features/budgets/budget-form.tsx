"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { type NumberFormat } from "@/lib/money";
import { deleteBudget, saveBudget } from "./budget.actions";
import { useSaveAction } from "@/hooks/use-save-action";
import { lastDay, type BudgetText, type CategoryChoice, type Line } from "./budget-parts";

export function BudgetForm({
  line,
  monthKey,
  categories,
  format,
  text,
  onDone,
}: {
  line: Line | null;
  monthKey: string;
  categories: CategoryChoice[];
  format: NumberFormat;
  text: BudgetText;
  onDone: () => void;
}) {
  const { t, common, errors } = text;
  const [categoryAppId, setCategoryAppId] = useState<string | null>(line?.categoryAppId ?? null);
  const [amount, setAmount] = useState<number | null>(line?.amountIdr ?? null);
  const [start, setStart] = useState(line?.start.slice(0, 7) ?? monthKey);
  const [end, setEnd] = useState(line?.end?.slice(0, 7) ?? "");
  const [confirming, setConfirming] = useState(false);
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  const categoryError = fields.categoryAppId ? t.errors.category : undefined;
  const amountError = fields.amountIdr ? t.errors.amount : undefined;
  const orderError = fields.endDate || fields.startDate ? t.errors.order : undefined;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            saveBudget(line?.appId ?? null, {
              categoryAppId: categoryAppId ?? "",
              amountIdr: amount ?? 0,
              startDate: start ? `${start}-01` : "",
              endDate: end ? lastDay(end) : "",
            }),
          common.saved,
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{line ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="budget-category" label={t.category} error={categoryError}>
          <ChoiceSelect<string | null>
            id="budget-category"
            search={common.listSearch}
            value={categoryAppId}
            onValueChange={setCategoryAppId}
            placeholder={t.category}
            choices={categories.map((c) => ({ value: c.appId, label: c.name, detail: c.parent ?? undefined }))}
            {...describedBy("budget-category", categoryError)}
          />
        </Field>
        <Field id="budget-amount" label={t.amount} error={amountError}>
          <AmountInput
            id="budget-amount"
            value={amount}
            onValueChange={setAmount}
            currency="IDR"
            format={format}
            invalidText={common.calculatorInvalid}
            resultText={common.calculatorResult}
            calculator={common.calculator}
            {...describedBy("budget-amount", amountError)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="budget-start" label={t.start}>
            <DateField id="budget-start" period="month" value={start} onChange={setStart} common={common} />
          </Field>
          <Field id="budget-end" label={t.end} error={orderError}>
            <DateField id="budget-end" period="month" value={end} onChange={setEnd} clearLabel={t.noEnd} common={common} {...describedBy("budget-end", orderError)} />
          </Field>
        </div>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        {confirming && line ? (
          <div className="flex w-full flex-col gap-2">
            <p className="text-sm">{t.deleteConfirm}</p>
            <div className="flex gap-2">
              <Button type="button" variant="destructive" disabled={pending} onClick={() => run(() => deleteBudget(line.appId), common.deleted)}>
                {pending ? common.deleting : common.delete}
              </Button>
              <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
                {common.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button type="submit" disabled={pending}>
              {pending ? common.saving : common.saveAs.budget}
            </Button>
            {line && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
                {common.delete}
              </Button>
            )}
          </>
        )}
      </SheetFooter>
    </form>
  );
}
