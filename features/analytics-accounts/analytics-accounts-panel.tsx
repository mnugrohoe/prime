"use client";

import { SenText } from "@/components/money";
import { useState, useTransition } from "react";
import { FolderKanbanIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { DateRangeField } from "@/components/date-range-field";
import { rangeLabel, type DayRange } from "@/components/date-range.rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { AmountInput } from "@/components/amount-input";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { formatDate, toIsoDay } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { saveAnalyticsAccount, setAnalyticsAccountActive } from "./analytics-account.actions";
import type { AnalyticsAccount } from "./analytics-account.rules";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch, type ViewText } from "@/components/view-switch";

// Analytics accounts: events and projects that transactions are tagged with, as a list or cards.

const modes = ["list", "cards"] as const;

export interface AnalyticsText {
  views: ViewText;
  t: Messages["analyticsAccounts"];
  common: Messages["common"];
  errors: Messages["errors"];
}

export function AnalyticsAccountsPanel({
  accounts,
  spentIdr,
  format,
  locale,
  text,
}: {
  accounts: AnalyticsAccount[];
  /** IDR spent per analytics account, expenses minus refunds. */
  spentIdr: Record<string, number>;
  format: NumberFormat;
  /** Intl locale. */
  locale: string;
  text: AnalyticsText;
}) {
  const { t, common } = text;
  const [editing, setEditing] = useState<AnalyticsAccount | "new" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const shown = accounts.filter((a) => showInactive || a.active);
  const inactiveCount = accounts.filter((a) => !a.active).length;
  const [view, setView] = useViewMode("analytics-accounts", modes, "list");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
        <div className="flex flex-wrap items-center gap-4">
          {inactiveCount > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={showInactive} onCheckedChange={setShowInactive} />
              {common.showInactive} ({inactiveCount})
            </label>
          )}
          {accounts.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<FolderKanbanIcon />} caption={t.empty} />
      ) : view === "cards" ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((account) => {
            const spent = spentIdr[account.appId] ?? 0;
            const over = account.budgetIdr !== null && spent > account.budgetIdr;
            return (
              <li key={account.appId}>
                <button
                  type="button"
                  onClick={() => setEditing(account)}
                  className="flex h-full w-full flex-col gap-1 rounded-xl border bg-card p-4 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className={account.active ? "" : "text-muted-foreground"}>{account.name}</span>
                    {!account.active && <Badge variant="secondary">{common.inactive}</Badge>}
                  </span>
                  <span className={`font-heading text-xl font-semibold tabular-nums ${over ? "text-destructive" : ""}`}>
                    <SenText format={format}>{spent < 0 ? t.surplus.replace("{amount}", formatMoney(-spent, "IDR", format)) : formatMoney(spent, "IDR", format)}</SenText>
                  </span>
                  {account.budgetIdr !== null && (
                    <>
                      <span aria-hidden className="h-1.5 rounded-full bg-muted">
                        <span className={`block h-full rounded-full ${over ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.max(0, Math.min(1, spent / account.budgetIdr)) * 100}%` }} />
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        <SenText format={format}>{t.spentOf.replace("{spent}", formatMoney(Math.max(0, spent), "IDR", format)).replace("{budget}", formatMoney(account.budgetIdr, "IDR", format))}</SenText>
                      </span>
                    </>
                  )}
                  {account.startDate && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {account.endDate
                        ? t.period.replace("{start}", formatDate(account.startDate)).replace("{end}", formatDate(account.endDate))
                        : t.openEnded.replace("{start}", formatDate(account.startDate))}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {shown.map((account) => {
            const spent = spentIdr[account.appId] ?? 0;
            const over = account.budgetIdr !== null && spent > account.budgetIdr;
            return (
              <li key={account.appId}>
                <button
                  type="button"
                  onClick={() => setEditing(account)}
                  className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-2 text-sm">
                      <span className={account.active ? "" : "text-muted-foreground"}>{account.name}</span>
                      {!account.active && <Badge variant="secondary">{common.inactive}</Badge>}
                    </span>
                    {account.startDate && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {account.endDate
                          ? t.period.replace("{start}", formatDate(account.startDate)).replace("{end}", formatDate(account.endDate))
                          : t.openEnded.replace("{start}", formatDate(account.startDate))}
                      </span>
                    )}
                  </span>
                  <span className={`text-sm tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`}>
                    <SenText format={format}>
                      {spent < 0
                        ? t.surplus.replace("{amount}", formatMoney(-spent, "IDR", format))
                        : account.budgetIdr !== null
                        ? t.spentOf
                            .replace("{spent}", formatMoney(spent, "IDR", format))
                            .replace("{budget}", formatMoney(account.budgetIdr, "IDR", format))
                        : t.spent.replace("{spent}", formatMoney(spent, "IDR", format))}
                    </SenText>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <AnalyticsAccountForm
              key={editing === "new" ? "new" : editing.appId}
              account={editing === "new" ? null : editing}
              spent={editing === "new" ? 0 : (spentIdr[editing.appId] ?? 0)}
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

function AnalyticsAccountForm({
  account,
  spent,
  format,
  locale,
  text,
  onDone,
}: {
  account: AnalyticsAccount | null;
  spent: number;
  format: NumberFormat;
  locale: string;
  text: AnalyticsText;
  onDone: () => void;
}) {
  const { t, common, errors } = text;
  const [name, setName] = useState(account?.name ?? "");
  const [budget, setBudget] = useState<number | null>(account?.budgetIdr ?? null);
  // the period is one range; "No end date" keeps only its first day (an open-ended account)
  const [range, setRange] = useState<DayRange | null>(() => {
    const start = account?.startDate ? toIsoDay(account.startDate) : null;
    const end = account?.endDate ? toIsoDay(account.endDate) : null;
    const from = start ?? end;
    return from ? { from, to: end ?? from } : null;
  });
  const [noEnd, setNoEnd] = useState(!!account?.startDate && !account.endDate);
  const [remarks, setRemarks] = useState(account?.remarks ?? "");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? errors.VALIDATION : undefined;
  const datesError = fields.endDate || fields.startDate ? t.errors.order : undefined;

  function run(action: () => Promise<ActionResult<unknown>>) {
    startTransition(async () => {
      const saved = await action();
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() =>
          saveAnalyticsAccount(account?.appId ?? null, {
            name,
            budgetIdr: budget,
            startDate: range?.from ?? "",
            endDate: range && !noEnd ? range.to : "",
            remarks,
          }),
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{account ? t.edit : t.add}</SheetTitle>
        {account && (
          <SheetDescription className="tabular-nums">
            <SenText format={format}>{spent < 0 ? t.surplus.replace("{amount}", formatMoney(-spent, "IDR", format)) : t.spent.replace("{spent}", formatMoney(spent, "IDR", format))}</SenText>
          </SheetDescription>
        )}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="aa-name" label={t.name} error={nameError}>
          <Input id="aa-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required {...describedBy("aa-name", nameError)} />
        </Field>
        <Field id="aa-budget" label={t.budget} hint={common.optional}>
          <AmountInput
            id="aa-budget"
            value={budget}
            onValueChange={setBudget}
            currency="IDR"
            format={format}
            invalidText={common.calculatorInvalid}
            resultText={common.calculatorResult}
            calculator={common.calculator}
            aria-describedby="aa-budget-hint"
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Field id="aa-dates" label={t.dates} hint={common.optional} error={datesError}>
            <DateRangeField
              id="aa-dates"
              value={range}
              onChange={setRange}
              locale={locale}
              text={common.dateRange}
              cancelText={common.cancel}
              clearLabel={t.noDates}
              formatValue={noEnd ? (r) => t.openEnded.replace("{start}", rangeLabel({ from: r.from, to: r.from }, locale)) : undefined}
              maxYear={new Date().getFullYear() + 2}
              {...describedBy("aa-dates", datesError, common.optional)}
            />
          </Field>
          {range && (
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
              <Checkbox checked={noEnd} onCheckedChange={(checked) => setNoEnd(checked === true)} />
              {t.noEnd}
            </label>
          )}
        </div>
        <Field id="aa-remarks" label={t.remarks}>
          <Input id="aa-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={200} />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.save}
        </Button>
        {account && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => setAnalyticsAccountActive(account.appId, !account.active))}
          >
            {account.active ? common.deactivate : common.activate}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}
