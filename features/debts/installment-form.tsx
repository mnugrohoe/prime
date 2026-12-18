"use client";

import { SenText } from "@/components/money";
import { useState, useTransition } from "react";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { WholeNumberField } from "@/components/whole-number-field";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { parseDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { isGroup, treeOrder } from "@/features/categories/client";
import type { Lookups } from "@/features/transactions/client";
import { installmentPlan } from "./debt.rules";
import type { DebtsText } from "./debts-board";
import { saveInstallment } from "./installment.actions";
import { useDayText } from "@/components/day-text";

export function InstallmentForm({ lookups, text, onDone }: { lookups: Lookups; text: DebtsText; onDone: () => void }) {
  const writeDay = useDayText();
  const { t, common, errors } = text;
  const cards = lookups.accounts.filter((a) => a.active && a.type === "CREDIT_CARD");
  const categories = treeOrder(lookups.categories.filter((c) => c.type === "EXPENSE" && c.active && !isGroup(c, lookups.categories)));
  const [name, setName] = useState("");
  const [monthly, setMonthly] = useState<number | null>(null);
  const [months, setMonths] = useState<number | null>(12);
  const [accountAppId, setAccountAppId] = useState<string | null>(cards.length === 1 ? cards[0]!.appId : null);
  const [categoryAppId, setCategoryAppId] = useState<string | null>(categories.find((c) => c.name === "Installments")?.appId ?? null);
  const [firstDate, setFirstDate] = useState(lookups.today);
  const [description, setDescription] = useState("");
  const [adminFee, setAdminFee] = useState<number | null>(null);
  const [adminCategoryAppId, setAdminCategoryAppId] = useState<string | null>(categories.find((c) => c.name === "Bank & Admin Fees")?.appId ?? null);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? common.nameRequired : undefined;
  const amountError = fields.monthly ? t.errors.amount : undefined;
  const monthsError = fields.months ? t.installment.monthsError : undefined;
  const cardError = fields.accountAppId ? errors.VALIDATION : undefined;
  const categoryError = fields.categoryAppId ? errors.VALIDATION : undefined;
  const adminError = fields.adminFee ? t.errors.amount : undefined;
  const adminCategoryError = fields.adminCategoryAppId ? errors.VALIDATION : undefined;
  const currency = cards.find((a) => a.appId === accountAppId)?.currency ?? "IDR";
  const first = parseDay(firstDate);
  const count = months ?? 0;
  const plan = first && monthly && count >= 2 ? installmentPlan(monthly, count, first) : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const saved = await saveInstallment({
            name,
            monthly: monthly ?? 0,
            months: count,
            accountAppId: accountAppId ?? "",
            categoryAppId: categoryAppId ?? "",
            firstDate,
            description,
            // empty or 0 is no fee
            adminFee: adminFee || null,
            adminCategoryAppId: adminCategoryAppId ?? "",
          });
          setResult(saved);
          if (saved.ok) {
            toast.add({ title: common.saved, type: "success" });
            onDone();
          } else if (Object.keys(fieldErrorsOf(saved)).length === 0) {
            toast.add({ title: errors[saved.error.code] ?? errors.STORAGE, type: "error" });
          }
        });
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{t.installment.add}</SheetTitle>
        <SheetDescription>{t.installment.hint}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="inst-name" label={t.name} error={nameError}>
          <Input id="inst-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required {...describedBy("inst-name", nameError)} />
        </Field>
        <Field id="inst-card" label={t.installment.card} error={cardError}>
          <ChoiceSelect<string | null>
            id="inst-card"
            value={accountAppId}
            onValueChange={setAccountAppId}
            placeholder={t.installment.card}
            choices={cards.map((a) => ({ value: a.appId, label: a.name }))}
            {...describedBy("inst-card", cardError)}
          />
        </Field>
        <Field id="inst-monthly" label={t.installment.monthly} error={amountError}>
          <AmountInput
            id="inst-monthly"
            value={monthly}
            onValueChange={setMonthly}
            currency={currency}
            format={lookups.format}
            invalidText={common.calculatorInvalid}
            resultText={common.calculatorResult}
            calculator={common.calculator}
            {...describedBy("inst-monthly", amountError)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="inst-months" label={t.installment.months} error={monthsError}>
            <WholeNumberField id="inst-months" label={t.installment.months} value={months} onChange={setMonths} min={2} max={120} common={common} {...describedBy("inst-months", monthsError)} />
          </Field>
          <Field id="inst-first" label={t.installment.firstDate}>
            <DateField id="inst-first" value={firstDate} onChange={setFirstDate} locale={lookups.locale} common={common} />
          </Field>
        </div>
        <Field id="inst-category" label={t.installment.category} error={categoryError}>
          <ChoiceSelect<string | null>
            id="inst-category"
            search={common.listSearch}
            value={categoryAppId}
            onValueChange={setCategoryAppId}
            placeholder={t.installment.category}
            choices={categories.map((c) => ({ value: c.appId, label: c.name }))}
            {...describedBy("inst-category", categoryError)}
          />
        </Field>
        <Field id="inst-admin" label={t.installment.adminFee} error={adminError}>
          <AmountInput
            id="inst-admin"
            value={adminFee}
            onValueChange={setAdminFee}
            currency={currency}
            format={lookups.format}
            invalidText={common.calculatorInvalid}
            resultText={common.calculatorResult}
            calculator={common.calculator}
            {...describedBy("inst-admin", adminError)}
          />
        </Field>
        {!!adminFee && (
          <Field id="inst-admin-category" label={t.installment.adminCategory} error={adminCategoryError}>
            <ChoiceSelect<string | null>
              id="inst-admin-category"
              search={common.listSearch}
              value={adminCategoryAppId}
              onValueChange={setAdminCategoryAppId}
              placeholder={t.installment.adminCategory}
              choices={categories.map((c) => ({ value: c.appId, label: c.name }))}
              {...describedBy("inst-admin-category", adminCategoryError)}
            />
          </Field>
        )}
        <Field id="inst-description" label={t.descriptionLabel}>
          <Input id="inst-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </Field>
        {plan && (
          <p className="text-sm text-muted-foreground tabular-nums">
            <SenText format={lookups.format}>{t.installment.summary.replace("{total}", formatMoney(plan.total, currency, lookups.format)).replace("{date}", writeDay(plan.endDate))}</SenText>
          </p>
        )}
      </div>
      <SheetFooter>
        <Button type="submit" disabled={pending}>
          {common.save}
        </Button>
      </SheetFooter>
    </form>
  );
}
