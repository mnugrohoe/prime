"use client";

import { DateField } from "@/components/date-field";
import { WholeNumberField } from "@/components/whole-number-field";
import { InfoTip } from "@/components/info-tip";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { isGroup, treeOrder } from "@/features/categories/client";
import { type Lookups } from "@/features/transactions/client";
import { deleteRecurring, saveRecurring } from "./recurring.actions";
import { recurringTypes, type RecurringType } from "./recurring.rules";
import { useSaveAction } from "@/hooks/use-save-action";
import { type BillItem, type RecurringText, weekdayName } from "./recurring-parts";

export function RecurringForm({
  bill,
  debts,
  lookups,
  text,
  onDone,
}: {
  bill: BillItem | null;
  debts: { appId: string; name: string; open: boolean }[];
  lookups: Lookups;
  text: RecurringText;
  onDone: () => void;
}) {
  const { t, common, errors } = text;
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState<number | null>(bill?.amount ?? null);
  const [isVariable, setIsVariable] = useState(bill?.isVariable ?? false);
  const [categoryAppId, setCategoryAppId] = useState<string | null>(bill?.categoryAppId || null);
  const [accountAppId, setAccountAppId] = useState<string | null>(bill?.accountAppId || null);
  // a card pays its bills by itself: a new bill on a credit card starts with auto pay on, until switched by hand
  const [autoPay, setAutoPay] = useState(bill?.autoPay ?? false);
  const [autoPayTouched, setAutoPayTouched] = useState(bill !== null);
  const [type, setType] = useState<RecurringType>(bill?.type ?? "MONTHLY");
  const [interval, setEvery] = useState<number | null>(bill?.interval ?? 1);
  const [schedule, setSchedule] = useState(bill?.schedule ?? "");
  const [startDate, setStartDate] = useState(bill?.startDate ?? lookups.today);
  const [endDate, setEndDate] = useState(bill?.endDate ?? "");
  const [debtAppId, setDebtAppId] = useState<string | null>(bill?.debtAppId ?? null);
  const [remarks, setRemarks] = useState(bill?.remarks ?? "");
  const [confirming, setConfirming] = useState(false);
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? common.nameRequired : undefined;
  const amountError = fields.amount ? t.errors.amount : undefined;
  const categoryError = fields.categoryAppId ? t.errors.category : undefined;
  const accountError = fields.accountAppId ? t.errors.account : undefined;
  const scheduleError = fields.schedule ? t.errors.schedule : undefined;
  const orderError = fields.endDate ? t.errors.order : undefined;

  // a bill keeps the category and account it has; a new pick is an active one (not a group)
  const categories = treeOrder(
    lookups.categories.filter((c) => c.appId === bill?.categoryAppId || (c.active && !isGroup(c, lookups.categories))),
  );
  const accounts = lookups.accounts.filter((a) => a.active || a.appId === bill?.accountAppId);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            saveRecurring(bill?.appId ?? null, {
              name,
              amount: amount ?? 0,
              isVariable,
              autoPay,
              categoryAppId: categoryAppId ?? "",
              accountAppId: accountAppId ?? "",
              type,
              interval: interval ?? 1,
              schedule: type === "DAILY" ? "" : schedule.trim(),
              startDate,
              endDate,
              remindSchedule: bill?.remindSchedule ?? "",
              debtAppId: debtAppId ?? "",
              remarks,
            }),
          common.saved,
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{bill ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="bill-name" label={t.name} error={nameError}>
          <Input id="bill-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required {...describedBy("bill-name", nameError)} />
        </Field>
        <div className="flex flex-col gap-2">
          <Field id="bill-amount" label={t.amount} error={amountError}>
            <AmountInput
              id="bill-amount"
              value={amount}
              onValueChange={setAmount}
              currency={accounts.find((a) => a.appId === accountAppId)?.currency ?? "IDR"}
              format={lookups.format}
              invalidText={common.calculatorInvalid}
              resultText={common.calculatorResult}
              calculator={common.calculator}
              {...describedBy("bill-amount", amountError)}
            />
          </Field>
          <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
            <Checkbox checked={isVariable} onCheckedChange={(checked) => setIsVariable(checked === true)} />
            {t.isVariable}
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="bill-category" label={t.category} error={categoryError}>
            <ChoiceSelect<string | null>
              id="bill-category"
              search={common.listSearch}
              value={categoryAppId}
              onValueChange={setCategoryAppId}
              placeholder={t.category}
              choices={categories.map((c) => ({ value: c.appId, label: c.name, detail: text.entry.types[c.type] }))}
              {...describedBy("bill-category", categoryError)}
            />
          </Field>
          <Field id="bill-account" label={t.account} error={accountError}>
            <ChoiceSelect<string | null>
              id="bill-account"
              search={common.listSearch}
              value={accountAppId}
              onValueChange={(next) => {
                setAccountAppId(next);
                if (!autoPayTouched) setAutoPay(accounts.find((a) => a.appId === next)?.type === "CREDIT_CARD");
              }}
              placeholder={t.account}
              choices={accounts.map((a) => ({ value: a.appId, label: a.name, detail: a.currency }))}
              {...describedBy("bill-account", accountError)}
            />
          </Field>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-4 md:min-h-0">
          <span className="flex items-center gap-1">
            <label htmlFor="bill-auto-pay" className="text-sm font-medium">
              {t.autoPay}
            </label>
            <InfoTip label={common.aboutTip.replace("{title}", t.autoPay)}>{t.autoPayHint}</InfoTip>
          </span>
          <Switch
            id="bill-auto-pay"
            checked={autoPay}
            onCheckedChange={(checked) => {
              setAutoPay(checked);
              setAutoPayTouched(true);
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field id="bill-type" label={t.type}>
            <ChoiceSelect<RecurringType>
              id="bill-type"
              value={type}
              onValueChange={(next) => {
                setType(next);
                setSchedule("");
              }}
              choices={recurringTypes.map((r) => ({ value: r, label: t.types[r] }))}
            />
          </Field>
          <Field id="bill-interval" label={`${t.interval} (${t.intervalUnit[type]})`}>
            <WholeNumberField id="bill-interval" label={`${t.interval} (${t.intervalUnit[type]})`} value={interval} onChange={setEvery} min={1} max={1000} common={common} />
          </Field>
        </div>
        {type !== "DAILY" && (
          <Field id="bill-schedule" label={t.schedule} hint={t.scheduleHint[type]} error={scheduleError}>
            {type === "WEEKLY" ? (
              <ChoiceSelect<string>
                id="bill-schedule"
                value={schedule}
                onValueChange={setSchedule}
                choices={[
                  { value: "", label: t.sameAsStart },
                  ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: weekdayName(n, lookups.locale) })),
                ]}
                {...describedBy("bill-schedule", scheduleError, t.scheduleHint[type])}
              />
            ) : (
              <Input
                id="bill-schedule"
                inputMode={type === "MONTHLY" ? "numeric" : "text"}
                placeholder={type === "MONTHLY" ? "5" : "03-15"}
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                maxLength={5}
                {...describedBy("bill-schedule", scheduleError, t.scheduleHint[type])}
              />
            )}
          </Field>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Field id="bill-start" label={t.startDate}>
            <DateField id="bill-start" value={startDate} onChange={setStartDate} locale={lookups.locale} common={common} />
          </Field>
          <Field id="bill-end" label={t.endDate} hint={common.optional} error={orderError}>
            <DateField
              id="bill-end"
              value={endDate}
              onChange={setEndDate}
              locale={lookups.locale}
              common={common}
              clearLabel={t.noEnd}
              {...describedBy("bill-end", orderError, common.optional)}
            />
          </Field>
        </div>
        {debts.some((d) => d.open || d.appId === debtAppId) && (
          <Field id="bill-debt" label={t.debt} hint={common.optional}>
            <ChoiceSelect<string | null>
              id="bill-debt"
              value={debtAppId}
              onValueChange={setDebtAppId}
              // open debts only, and the one the bill already pays (owner 2026-12-08: settled ones were listed too)
              choices={[
                { value: null, label: common.none },
                ...debts.filter((d) => d.open || d.appId === debtAppId).map((d) => ({ value: d.appId, label: d.name })),
              ]}
            />
          </Field>
        )}
        <Field id="bill-remarks" label={t.remarks} hint={common.optional}>
          <Input id="bill-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={200} />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {result.error.code === "LINKED" ? t.errors.linked : (errors[result.error.code] ?? errors.STORAGE)}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        {confirming && bill ? (
          <div className="flex w-full flex-col gap-2">
            <p className="text-sm">{t.deleteConfirm}</p>
            <div className="flex gap-2">
              <Button type="button" variant="destructive" disabled={pending} onClick={() => run(() => deleteRecurring(bill.appId), common.deleted)}>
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
              {pending ? common.saving : common.saveAs.bill}
            </Button>
            {bill && (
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
