"use client";

import { useState } from "react";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toIsoDay } from "@/lib/dates";
import { type NumberFormat } from "@/lib/money";
import { deleteLog, saveLog, saveRule, setRuleActive } from "./maintenance.actions";
import type { MaintenanceLog, MaintenanceRule } from "./maintenance.queries";
import { useSaveAction } from "@/hooks/use-save-action";
import type { MaintenanceText, Lists } from "./maintenance-panel";

// Maintenance's forms: a service rule, and a service done with its expense (split from maintenance-panel.tsx).

/** Runs a save, keeps its result for the field errors, and closes on success. */
function useSave(text: MaintenanceText, onDone: () => void) {
  const { t, common, errors } = text;
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  return {
    pending,
    run,
    errorOf(field: string) {
      const code = fields[field]?.[0];
      if (!code) return undefined;
      return code === "interval" || code === "account" || code === "category" || code === "required" ? t.errors[code] : errors.VALIDATION;
    },
    failure: result && !result.ok && !result.error.details?.fields ? (errors[result.error.code] ?? errors.STORAGE) : null,
  };
}

const wholeNumber = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : null;
};

function NumberField({ id, label, value, onChange, hint, error }: { id: string; label: string; value: number | null; onChange: (value: number | null) => void; hint?: string; error?: string }) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <Input id={id} inputMode="numeric" value={value ?? ""} onChange={(e) => onChange(wholeNumber(e.target.value))} {...describedBy(id, error, hint)} />
    </Field>
  );
}

const picks = (rows: { appId: string; name: string; active: boolean }[], keep: string) => rows.filter((r) => r.active || r.appId === keep).map((r) => ({ value: r.appId, label: r.name }));

export function RuleForm({ rule, assets, vendors, format, text, onDone }: Lists & { rule: MaintenanceRule | null; format: NumberFormat; text: MaintenanceText; onDone: () => void }) {
  const { t, common } = text;
  const [values, setValues] = useState(() => ({
    assetAppId: rule?.assetAppId ?? "",
    name: rule?.name ?? "",
    intervalMonths: rule?.intervalMonths ?? null,
    intervalKm: rule?.intervalKm ?? null,
    estimatedCostIdr: rule?.estimatedCostIdr ?? null,
    vendorAppId: rule?.vendorAppId ?? "",
    notes: rule?.notes ?? "",
  }));
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave(text, onDone);
  const vehicle = assets.find((a) => a.appId === values.assetAppId)?.vehicle ?? false;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.run(() => saveRule(rule?.appId ?? null, { ...values, intervalKm: vehicle ? values.intervalKm : null }));
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{rule ? t.editRule : t.addRule}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="rule-asset" label={t.asset} error={save.errorOf("assetAppId")}>
          <ChoiceSelect id="rule-asset" value={values.assetAppId} onValueChange={(v) => set("assetAppId", v)} choices={picks(assets, values.assetAppId)} search={common.listSearch} />
        </Field>
        <Field id="rule-name" label={t.name} error={save.errorOf("name")}>
          <Input id="rule-name" value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={60} required {...describedBy("rule-name", save.errorOf("name"))} />
        </Field>
        <NumberField id="rule-months" label={t.months} value={values.intervalMonths} onChange={(v) => set("intervalMonths", v)} error={save.errorOf("intervalMonths")} />
        {vehicle && <NumberField id="rule-km" label={t.km} value={values.intervalKm} onChange={(v) => set("intervalKm", v)} />}
        <Field id="rule-cost" label={t.estimate} hint={common.optional}>
          <AmountInput id="rule-cost" value={values.estimatedCostIdr} onValueChange={(v) => set("estimatedCostIdr", v)} currency="IDR" format={format} invalidText={common.calculatorInvalid} resultText={common.calculatorResult} calculator={common.calculator} aria-describedby="rule-cost-hint" />
        </Field>
        <Field id="rule-vendor" label={t.vendor} hint={common.optional}>
          <ChoiceSelect id="rule-vendor" value={values.vendorAppId} onValueChange={(v) => set("vendorAppId", v)} choices={[{ value: "", label: common.none }, ...picks(vendors, values.vendorAppId)]} search={common.listSearch} />
        </Field>
        <Field id="rule-notes" label={t.parts} hint={common.optional}>
          <Input id="rule-notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} maxLength={200} />
        </Field>
        {save.failure && <p role="alert" className="text-sm text-destructive">{save.failure}</p>}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={save.pending}>
          {save.pending ? common.saving : common.save}
        </Button>
        {rule && (
          <Button type="button" variant="outline" disabled={save.pending} onClick={() => save.run(() => setRuleActive(rule.appId, !rule.active))}>
            {rule.active ? common.deactivate : common.activate}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

export function LogForm({
  log,
  preset,
  rules,
  lastKm,
  assets,
  vendors,
  accounts,
  format,
  locale,
  text,
  onDone,
}: Lists & {
  log: MaintenanceLog | null;
  preset: { assetAppId?: string; ruleAppId?: string };
  rules: MaintenanceRule[];
  lastKm: Map<string, number>;
  format: NumberFormat;
  locale: string;
  text: MaintenanceText;
  onDone: () => void;
}) {
  const { t, common } = text;
  const [values, setValues] = useState(() => {
    const rule = rules.find((r) => r.appId === preset.ruleAppId);
    return {
      assetAppId: log?.assetAppId ?? preset.assetAppId ?? "",
      ruleAppId: log?.ruleAppId ?? rule?.appId ?? "",
      date: toIsoDay(log?.date ?? new Date()),
      odometerKm: log?.odometerKm ?? null,
      costIdr: log ? log.costIdr : (rule?.estimatedCostIdr ?? null),
      vendorAppId: log?.vendorAppId ?? rule?.vendorAppId ?? "",
      accountAppId: log?.accountAppId ?? "",
      notes: log?.notes ?? "",
    };
  });
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave(text, onDone);
  const asset = assets.find((a) => a.appId === values.assetAppId);
  const last = lastKm.get(values.assetAppId);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.run(() => saveLog(log?.appId ?? null, values));
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{log ? t.editLog : t.addLog}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="log-asset" label={t.asset} error={save.errorOf("assetAppId")}>
          <ChoiceSelect id="log-asset" value={values.assetAppId} onValueChange={(v) => setValues((old) => ({ ...old, assetAppId: v, ruleAppId: "" }))} choices={picks(assets, values.assetAppId)} search={common.listSearch} />
        </Field>
        <Field id="log-rule" label={t.rule} hint={common.optional} error={save.errorOf("ruleAppId")}>
          <ChoiceSelect
            id="log-rule"
            value={values.ruleAppId}
            onValueChange={(v) => set("ruleAppId", v)}
            choices={[{ value: "", label: common.none }, ...rules.filter((r) => r.assetAppId === values.assetAppId).map((r) => ({ value: r.appId, label: r.name }))]}
          />
        </Field>
        <Field id="log-date" label={t.date} error={save.errorOf("date")}>
          <DateField id="log-date" value={values.date} onChange={(v) => set("date", v)} locale={locale} common={common} {...describedBy("log-date", save.errorOf("date"))} />
        </Field>
        {asset?.vehicle && (
          <NumberField
            id="log-odometer"
            label={t.odometer}
            value={values.odometerKm}
            onChange={(v) => set("odometerKm", v)}
            hint={last === undefined ? undefined : t.lastOdometer.replace("{n}", String(last))}
            error={save.errorOf("odometerKm")}
          />
        )}
        <Field id="log-vendor" label={t.vendor} hint={common.optional}>
          <ChoiceSelect id="log-vendor" value={values.vendorAppId} onValueChange={(v) => set("vendorAppId", v)} choices={[{ value: "", label: common.none }, ...picks(vendors, values.vendorAppId)]} search={common.listSearch} />
        </Field>
        <Field id="log-cost" label={t.cost} hint={common.optional} error={save.errorOf("costIdr")}>
          <AmountInput id="log-cost" value={values.costIdr} onValueChange={(v) => set("costIdr", v)} currency="IDR" format={format} invalidText={common.calculatorInvalid} resultText={common.calculatorResult} calculator={common.calculator} aria-describedby="log-cost-hint" />
        </Field>
        {!!values.costIdr && (
          <Field id="log-account" label={t.paidFrom} hint={t.expenseHint} error={save.errorOf("accountAppId")}>
            <ChoiceSelect
              id="log-account"
              value={values.accountAppId}
              onValueChange={(v) => set("accountAppId", v)}
              choices={picks(accounts.filter((a) => a.currency === "IDR"), values.accountAppId)}
              search={common.listSearch}
              {...describedBy("log-account", save.errorOf("accountAppId"), t.expenseHint)}
            />
          </Field>
        )}
        <Field id="log-notes" label={t.notes} hint={common.optional}>
          <Input id="log-notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} maxLength={200} />
        </Field>
        {save.failure && <p role="alert" className="text-sm text-destructive">{save.failure}</p>}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={save.pending}>
          {save.pending ? common.saving : common.save}
        </Button>
        {log && (
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="outline" disabled={save.pending} />}>{common.delete}</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
                <AlertDialogDescription>{t.deleteText}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
                <AlertDialogAction render={<Button variant="destructive" />} onClick={() => save.run(() => deleteLog(log.appId))}>
                  {common.delete}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </SheetFooter>
    </form>
  );
}
