"use client";

import { useState, useTransition } from "react";
import { FolderKanbanIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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

// Settings → Analytics accounts: events and projects that transactions are tagged with.

export interface AnalyticsText {
  t: Messages["analyticsAccounts"];
  common: Messages["common"];
  errors: Messages["errors"];
}

export function AnalyticsAccountsPanel({
  accounts,
  spentIdr,
  format,
  text,
}: {
  accounts: AnalyticsAccount[];
  /** IDR spent per analytics account, expenses minus refunds. */
  spentIdr: Record<string, number>;
  format: NumberFormat;
  text: AnalyticsText;
}) {
  const { t, common } = text;
  const [editing, setEditing] = useState<AnalyticsAccount | "new" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const shown = accounts.filter((a) => showInactive || a.active);
  const inactiveCount = accounts.filter((a) => !a.active).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
        {inactiveCount > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={showInactive} onCheckedChange={setShowInactive} />
            {common.showInactive} ({inactiveCount})
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border px-4 py-6 text-sm text-muted-foreground">
          <FolderKanbanIcon className="size-4" /> {t.empty}
        </p>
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
                    {account.budgetIdr !== null
                      ? t.spentOf
                          .replace("{spent}", formatMoney(spent, "IDR", format))
                          .replace("{budget}", formatMoney(account.budgetIdr, "IDR", format))
                      : t.spent.replace("{spent}", formatMoney(spent, "IDR", format))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {editing !== null && (
            <AnalyticsAccountForm
              key={editing === "new" ? "new" : editing.appId}
              account={editing === "new" ? null : editing}
              spent={editing === "new" ? 0 : (spentIdr[editing.appId] ?? 0)}
              format={format}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function AnalyticsAccountForm({
  account,
  spent,
  format,
  text,
  onDone,
}: {
  account: AnalyticsAccount | null;
  spent: number;
  format: NumberFormat;
  text: AnalyticsText;
  onDone: () => void;
}) {
  const { t, common, errors } = text;
  const [name, setName] = useState(account?.name ?? "");
  const [budget, setBudget] = useState<number | null>(account?.budgetIdr ?? null);
  const [start, setStart] = useState(account?.startDate ? toIsoDay(account.startDate) : "");
  const [end, setEnd] = useState(account?.endDate ? toIsoDay(account.endDate) : "");
  const [remarks, setRemarks] = useState(account?.remarks ?? "");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? errors.VALIDATION : undefined;
  const endError = fields.endDate ? t.errors.order : undefined;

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
          saveAnalyticsAccount(account?.appId ?? null, { name, budgetIdr: budget, startDate: start, endDate: end, remarks }),
        );
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{account ? t.edit : t.add}</SheetTitle>
        {account && (
          <SheetDescription className="tabular-nums">{t.spent.replace("{spent}", formatMoney(spent, "IDR", format))}</SheetDescription>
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
        <div className="grid grid-cols-2 gap-4">
          <Field id="aa-start" label={t.start}>
            <Input id="aa-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field id="aa-end" label={t.end} error={endError}>
            <Input id="aa-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} {...describedBy("aa-end", endError)} />
          </Field>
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
