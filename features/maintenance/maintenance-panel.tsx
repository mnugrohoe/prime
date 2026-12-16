"use client";

import { useState, useTransition } from "react";
import { PlusIcon, WrenchIcon } from "lucide-react";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { FormSheetContent } from "@/components/device";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { formatDate, toIsoDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { deleteLog, saveLog, saveRule, setRuleActive } from "./maintenance.actions";
import { odometers, type RuleStanding } from "./maintenance.overview";
import type { MaintenanceLog, MaintenanceRule } from "./maintenance.queries";

export interface MaintenanceText {
  t: Messages["maintenance"];
  common: Messages["common"];
  errors: Messages["errors"];
}

interface AssetChoice {
  appId: string;
  name: string;
  vehicle: boolean;
  active: boolean;
}
interface VendorChoice {
  appId: string;
  name: string;
  active: boolean;
}
interface AccountChoice {
  appId: string;
  name: string;
  currency: string;
  active: boolean;
}

interface Lists {
  assets: AssetChoice[];
  vendors: VendorChoice[];
  accounts: AccountChoice[];
}

type Editing = { kind: "rule"; rule: MaintenanceRule | null } | { kind: "log"; log: MaintenanceLog | null; assetAppId?: string; ruleAppId?: string };

/** "in 12 days · 640 km left", or how far past. */
export function dueText({ due, next }: Pick<RuleStanding, "due" | "next">, t: Messages["maintenance"]): string {
  const parts: string[] = [];
  if (due.days !== null) parts.push(due.days < 0 ? t.daysPast.replace("{n}", String(-due.days)) : t.inDays.replace("{n}", String(due.days)));
  if (due.km !== null) parts.push(due.km <= 0 ? t.kmPast.replace("{n}", String(-due.km)) : t.inKm.replace("{n}", String(due.km)));
  if (parts.length === 0) return t.noService;
  return next.date ? `${parts.join(" · ")} (${formatDate(next.date)})` : parts.join(" · ");
}

export function MaintenancePanel({
  standings,
  logs,
  open,
  format,
  locale,
  text,
  ...lists
}: Lists & {
  standings: RuleStanding[];
  logs: MaintenanceLog[];
  /** What the address asks to open. */
  open: { log: string | null; asset: string | null; rule: string | null };
  format: NumberFormat;
  locale: string;
  text: MaintenanceText;
}) {
  const { t, common } = text;
  const [editing, setEditing] = useState<Editing | null>(() => {
    const log = logs.find((l) => l.appId === open.log);
    if (log) return { kind: "log", log };
    return open.asset ? { kind: "log", log: null, assetAppId: open.asset, ruleAppId: open.rule ?? undefined } : null;
  });
  const assetName = new Map(lists.assets.map((a) => [a.appId, a.name]));
  const ruleName = new Map(standings.map((s) => [s.rule.appId, s.rule.name]));
  const none = lists.assets.length === 0;
  const km = odometers(logs);
  const row = "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring";

  if (none) return <EmptyState icon={<WrenchIcon />} caption={t.noAssets} />;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="rules" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="rules" className="text-sm font-medium">{t.rules}</h2>
          <Button variant="outline" onClick={() => setEditing({ kind: "rule", rule: null })}>
            <PlusIcon /> {t.addRule}
          </Button>
        </div>
        {standings.length === 0 ? (
          <EmptyState icon={<WrenchIcon />} caption={t.noRules} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {standings.map((standing) => (
              <li key={standing.rule.appId}>
                <button type="button" onClick={() => setEditing({ kind: "rule", rule: standing.rule })} className={row}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">{`${assetName.get(standing.rule.assetAppId) ?? "?"} · ${standing.rule.name}`}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{dueText(standing, t)}</span>
                  </span>
                  {!standing.rule.active ? (
                    <Badge variant="secondary">{common.inactive}</Badge>
                  ) : (
                    (standing.due.state === "overdue" || standing.due.state === "soon") && (
                      <Badge variant={standing.due.state === "overdue" ? "destructive" : "secondary"}>{t.states[standing.due.state]}</Badge>
                    )
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="services" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="services" className="text-sm font-medium">{t.services}</h2>
          <Button onClick={() => setEditing({ kind: "log", log: null })}>
            <PlusIcon /> {t.addLog}
          </Button>
        </div>
        {logs.length === 0 ? (
          <EmptyState icon={<WrenchIcon />} caption={t.noLogs} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {logs.map((log) => (
              <li key={log.appId}>
                <button type="button" onClick={() => setEditing({ kind: "log", log })} className={row}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">
                      {[assetName.get(log.assetAppId) ?? "?", log.ruleAppId ? ruleName.get(log.ruleAppId) : log.notes].filter(Boolean).join(" · ")}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {[formatDate(log.date), log.odometerKm !== null && `${log.odometerKm} km`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {log.costIdr !== null && (
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                      <SenText format={format}>{formatMoney(log.costIdr, "IDR", format)}</SenText>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing?.kind === "rule" && <RuleForm key={editing.rule?.appId ?? "new"} rule={editing.rule} {...lists} format={format} text={text} onDone={() => setEditing(null)} />}
          {editing?.kind === "log" && (
            <LogForm
              key={editing.log?.appId ?? "new"}
              log={editing.log}
              preset={{ assetAppId: editing.assetAppId, ruleAppId: editing.ruleAppId }}
              rules={standings.map((s) => s.rule)}
              lastKm={km}
              {...lists}
              format={format}
              locale={locale}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

/** Runs a save, keeps its result for the field errors, and closes on success. */
function useSave(text: MaintenanceText, onDone: () => void) {
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const { t, errors, common } = text;
  return {
    pending,
    run(action: () => Promise<ActionResult<unknown>>) {
      startTransition(async () => {
        const saved = await action();
        setResult(saved);
        if (saved.ok) {
          toast.add({ title: common.saved, type: "success" });
          onDone();
        }
      });
    },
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

function RuleForm({ rule, assets, vendors, format, text, onDone }: Lists & { rule: MaintenanceRule | null; format: NumberFormat; text: MaintenanceText; onDone: () => void }) {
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

function LogForm({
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
