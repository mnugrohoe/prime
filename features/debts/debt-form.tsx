"use client";

import { DateField } from "@/components/date-field";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { type Lookups } from "@/features/transactions/client";
import { deleteDebt, saveDebt } from "./debt.actions";
import { debtTypes, type DebtType } from "./debt.rules";
import { useSaveAction } from "@/hooks/use-save-action";
import { type DebtItem, type DebtsText } from "./debts-parts";

export function DebtForm({ debt, lookups, text, onDone }: { debt: DebtItem | null; lookups: Lookups; text: DebtsText; onDone: () => void }) {
  const { t, common, errors } = text;
  const [name, setName] = useState(debt?.name ?? "");
  const [type, setType] = useState<DebtType>(debt?.type ?? "BORROWED");
  const [date, setDate] = useState(debt?.date ?? lookups.today);
  const [amount, setAmount] = useState<number | null>(debt?.amount ?? null);
  const [accountAppId, setAccountAppId] = useState<string | null>(debt?.accountAppId ?? null);
  const [description, setDescription] = useState(debt?.description ?? "");
  const [remarks, setRemarks] = useState(debt?.remarks ?? "");
  const [confirming, setConfirming] = useState(false);
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? common.nameRequired : undefined;
  const amountError = fields.amount ? t.errors.amount : undefined;
  const accounts = lookups.accounts.filter((a) => a.active || a.appId === debt?.accountAppId);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            saveDebt(debt?.appId ?? null, {
              date,
              type,
              name,
              description,
              amount: amount ?? 0,
              accountAppId: accountAppId ?? "",
              remarks,
              initialTransactionAppId: debt?.initialTransactionAppId ?? "",
            }),
          common.saved,
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{debt ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="debt-name" label={t.name} error={nameError}>
          <Input id="debt-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required {...describedBy("debt-name", nameError)} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="debt-type" label={t.type}>
            <ChoiceSelect<DebtType> id="debt-type" value={type} onValueChange={setType} choices={debtTypes.map((d) => ({ value: d, label: t.types[d] }))} />
          </Field>
          <Field id="debt-date" label={t.date}>
            <DateField id="debt-date" value={date} onChange={setDate} locale={lookups.locale} common={common} />
          </Field>
        </div>
        <Field id="debt-amount" label={t.amount} error={amountError}>
          <AmountInput
            id="debt-amount"
            value={amount}
            onValueChange={setAmount}
            currency={accounts.find((a) => a.appId === accountAppId)?.currency ?? "IDR"}
            format={lookups.format}
            invalidText={common.calculatorInvalid}
            resultText={common.calculatorResult}
            calculator={common.calculator}
            {...describedBy("debt-amount", amountError)}
          />
        </Field>
        <Field id="debt-account" label={t.account} hint={common.optional}>
          <ChoiceSelect<string | null>
            id="debt-account"
            search={common.listSearch}
            value={accountAppId}
            onValueChange={setAccountAppId}
            choices={[{ value: null, label: t.noAccount }, ...accounts.map((a) => ({ value: a.appId, label: a.name, detail: a.currency }))]}
          />
        </Field>
        <Field id="debt-description" label={t.descriptionLabel} hint={common.optional}>
          <Input id="debt-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </Field>
        <Field id="debt-remarks" label={t.remarks} hint={common.optional}>
          <Input id="debt-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={200} />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {result.error.code === "LINKED" ? t.errors.linked : (errors[result.error.code] ?? errors.STORAGE)}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        {confirming && debt ? (
          <div className="flex w-full flex-col gap-2">
            <p className="text-sm">{t.deleteConfirm}</p>
            <div className="flex gap-2">
              <Button type="button" variant="destructive" disabled={pending} onClick={() => run(() => deleteDebt(debt.appId), common.deleted)}>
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
              {pending ? common.saving : common.saveAs.debt}
            </Button>
            {debt && (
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
