"use client";

import { SenText } from "@/components/money";
import { DateField } from "@/components/date-field";
import { TitleWithTip } from "@/components/info-tip";
import { useState, useTransition } from "react";
import { CreditCardIcon, HandCoinsIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch, type ViewText } from "@/components/view-switch";
import type { ActionResult } from "@/lib/action-result";
import { formatDate } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney } from "@/lib/money";
import { EntrySheet, prefilledEntry, type FormTarget, type Lookups, type TransactionsText } from "@/features/transactions/client";
import { deleteDebt, saveDebt } from "./debt.actions";
import { DebtCards, DebtGraph } from "./debts-views";
import { debtCategoryName, debtTypes, type DebtProgress, type DebtType } from "./debt.rules";
import { InstallmentForm } from "./installment-form";

// Debts (docs/02-DESIGN.md §3.10): what you owe and what is owed to you on top, then Borrowed, Lent and
// Settled. A row opens the debt: its entries, Record repayment, Record more and Edit. A new debt is not
// in an account yet: "Record the money" saves that entry and marks it as the one the debt started with,
// so it is not counted twice. One layout for both devices.

const modes = ["list", "cards", "graph"] as const;

export interface DebtsText {
  views: ViewText;
  t: Messages["debts"];
  common: Messages["common"];
  errors: Messages["errors"];
  entry: TransactionsText;
}

export interface DebtItem extends DebtProgress {
  appId: string;
  name: string;
  type: DebtType;
  date: string;
  description: string | null;
  amount: number;
  accountAppId: string | null;
  remarks: string | null;
  initialTransactionAppId: string | null;
  /** The monthly bill that pays it (an installment), when there is one. */
  bill: { appId: string; name: string; amount: number; categoryAppId: string; accountAppId: string } | null;
  entries: { appId: string; day: string; amount: number; income: boolean; accountAppId: string; description: string | null }[];
}

type Action = "repay" | "more" | "start";

const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));

/** What a repayment usually is: the last one (an installment), never above what is left; the rest when none yet. */
function repaymentGuess(debt: DebtItem): number {
  const back = debt.entries.find((e) => e.appId !== debt.initialTransactionAppId && (debt.type === "BORROWED" ? !e.income : e.income));
  return back ? Math.min(back.amount, debt.remaining) : debt.remaining;
}

export function DebtsBoard({ debts, lookups, text }: { debts: DebtItem[]; lookups: Lookups; text: DebtsText }) {
  const { t } = text;
  const [open, setOpen] = useState<DebtItem | null>(null);
  const [editing, setEditing] = useState<DebtItem | "new" | null>(null);
  const [recording, setRecording] = useState<{ target: FormTarget; debt: DebtItem; action: Action } | null>(null);
  const [installment, setInstallment] = useState(false);
  const hasCard = lookups.accounts.some((a) => a.active && a.type === "CREDIT_CARD");
  const currencyOf = (debt: DebtItem) => lookups.accounts.find((a) => a.appId === debt.accountAppId)?.currency ?? "IDR";
  const money = (debt: DebtItem, amount: number) => formatMoney(amount, currencyOf(debt), lookups.format);
  const fallbackAccount =
    lookups.accounts.find((a) => a.active && a.person === lookups.defaultPerson)?.appId ?? lookups.accounts.find((a) => a.active)?.appId ?? "";

  const open_ = debts.filter((d) => !d.settled);
  const owe = open_.filter((d) => d.type === "BORROWED").reduce((sum, d) => sum + d.remaining, 0);
  const owed = open_.filter((d) => d.type === "LENT").reduce((sum, d) => sum + d.remaining, 0);
  const [view, setView] = useViewMode("debts", modes, "list");
  const groups = [
    ...debtTypes.map((type) => ({ key: type, label: t.types[type], rows: open_.filter((d) => d.type === type) })),
    { key: "settled", label: t.settled, rows: debts.filter((d) => d.settled) },
  ];

  function record(debt: DebtItem, action: Action) {
    // the money the debt started with moves the same way as "more"
    const name = debtCategoryName(debt.type, action === "repay" ? "repay" : "more");
    const category = lookups.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!category) {
      toast.add({ title: t.errors.category.replace("{name}", name), type: "error" });
      return;
    }
    setOpen(null);
    // a repayment of an installment is the bill's payment, so the bill counts it and does not charge it again
    const bill = action === "repay" ? debt.bill : null;
    setRecording({
      debt,
      action,
      target: {
        kind: "copy",
        keepLinks: true,
        title: action === "repay" ? t.repay : action === "more" ? t.more : t.recordStart[debt.type],
        note: (action === "repay" ? t.repayNote : action === "more" ? t.moreNote : t.startNote).replace("{name}", debt.name),
        // the money it started with is on the debt's date; the rest today
        keepDate: action === "start",
        entry: prefilledEntry({
          date: action === "start" ? debt.date : lookups.today,
          person: lookups.defaultPerson,
          categoryAppId: bill?.categoryAppId ?? category.appId,
          accountAppId: bill?.accountAppId ?? debt.accountAppId ?? fallbackAccount,
          amount: bill ? Math.min(bill.amount, debt.remaining) : action === "repay" ? repaymentGuess(debt) : action === "start" ? debt.amount : 0,
          recurringAppId: bill?.appId ?? null,
          description: debt.name,
          debtAppId: debt.appId,
        }),
      },
    });
  }

  /** Saves the debt with the entry it started with: a new one, or one already linked (picked in the list). */
  async function markStart(debt: DebtItem, appIds: string[]) {
    const first = appIds[0];
    if (!first) return;
    const saved = await saveDebt(debt.appId, {
      date: debt.date,
      type: debt.type,
      name: debt.name,
      description: debt.description ?? "",
      amount: debt.amount,
      accountAppId: debt.accountAppId ?? "",
      remarks: debt.remarks ?? "",
      initialTransactionAppId: first,
    });
    if (!saved.ok) toast.add({ title: text.errors[saved.error.code] ?? text.errors.STORAGE, type: "error" });
    else setOpen(null);
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {/* one header: title, then Add and the view switch in one row (audit 009 #5) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Button onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
          {hasCard && (
            <Button variant="outline" onClick={() => setInstallment(true)}>
              <CreditCardIcon /> {t.installment.add}
            </Button>
          )}
          {debts.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </header>

      {debts.length === 0 ? (
        <EmptyState icon={<HandCoinsIcon />} caption={t.empty} />
      ) : (
        <>
          {/* phone: one row per total, label and amount side by side, so a large sum never splits (audit 009 #3) */}
          <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="flex items-baseline justify-between gap-4 rounded-xl border p-4 sm:flex-col sm:justify-start sm:gap-1">
              <dt className="text-sm text-muted-foreground">{t.youOwe}</dt>
              <dd className="font-heading text-xl font-semibold whitespace-nowrap tabular-nums sm:text-2xl"><SenText format={lookups.format}>{formatMoney(owe, "IDR", lookups.format)}</SenText></dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 rounded-xl border p-4 sm:flex-col sm:justify-start sm:gap-1">
              <dt className="text-sm text-muted-foreground">{t.owedToYou}</dt>
              <dd className="font-heading text-xl font-semibold whitespace-nowrap tabular-nums sm:text-2xl"><SenText format={lookups.format}>{formatMoney(owed, "IDR", lookups.format)}</SenText></dd>
            </div>
          </dl>
          {view === "cards" && <DebtCards groups={groups} text={text} money={money} onOpen={setOpen} />}
          {view === "graph" && <DebtGraph debts={open_} text={text} money={money} onOpen={setOpen} />}
          {view === "list" && groups.map(({ key, label, rows }) =>
            rows.length === 0 ? null : (
              <section key={key} aria-labelledby={`debts-${key}`} className="flex flex-col gap-2">
                <h2 id={`debts-${key}`} className="text-sm font-medium">
                  {label}
                </h2>
                {/* a card per debt in a grid, not full-width rows (owner 2026-12-08, audit 011) */}
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {rows.map((debt) => (
                    <li key={debt.appId}>
                      <button
                        type="button"
                        onClick={() => setOpen(debt)}
                        className="flex h-full min-h-11 w-full flex-col gap-2 rounded-xl border bg-card p-4 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className={cn("truncate text-sm font-medium", debt.settled && "text-muted-foreground")}>{debt.name}</span>
                            <span className="truncate text-xs text-muted-foreground">
                              {[key === "settled" ? t.types[debt.type] : null, t.since.replace("{date}", day(debt.date)), debt.description]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                          <span className="text-sm tabular-nums">
                            <SenText format={lookups.format}>
                              {debt.settled
                                ? money(debt, debt.principal)
                                : t.remainingOf.replace("{remaining}", money(debt, debt.remaining)).replace("{principal}", money(debt, debt.principal))}
                            </SenText>
                          </span>
                        </span>
                        {!debt.settled && (
                          <span aria-hidden className="h-1.5 rounded-full bg-muted">
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(1, debt.repaid / debt.principal) * 100}%` }} />
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
        </>
      )}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <DebtDetail
              debt={open}
              money={money}
              lookups={lookups}
              text={text}
              onRecord={(action) => record(open, action)}
              onStart={(appId) => markStart(open, [appId])}
              onEdit={() => {
                setEditing(open);
                setOpen(null);
              }}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <Sheet open={installment} onOpenChange={setInstallment}>
        <FormSheetContent className="sm:max-w-md">
          {installment && <InstallmentForm lookups={lookups} text={text} onDone={() => setInstallment(false)} />}
        </FormSheetContent>
      </Sheet>

      <Sheet open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <DebtForm
              key={editing === "new" ? "new" : editing.appId}
              debt={editing === "new" ? null : editing}
              lookups={lookups}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <EntrySheet
        target={recording?.target ?? null}
        onClose={() => setRecording(null)}
        onSaved={(appIds) => {
          if (recording?.action === "start") void markStart(recording.debt, appIds);
        }}
        lookups={lookups}
        text={text.entry}
      />
    </div>
  );
}

function DebtDetail({
  debt,
  money,
  lookups,
  text,
  onRecord,
  onStart,
  onEdit,
}: {
  debt: DebtItem;
  money: (debt: DebtItem, amount: number) => string;
  lookups: Lookups;
  text: DebtsText;
  onRecord: (action: Action) => void;
  onStart: (entryAppId: string) => void;
  onEdit: () => void;
}) {
  const { t } = text;
  const accountName = (id: string | null) => lookups.accounts.find((a) => a.appId === id)?.name ?? t.noAccount;
  // a repayment moves money the other way from the debt: out for borrowed, in for lent
  const repayment = (income: boolean) => (debt.type === "BORROWED" ? !income : income);
  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>{debt.name}</SheetTitle>
        <SheetDescription className="tabular-nums">
          {t.types[debt.type]} · {t.since.replace("{date}", day(debt.date))}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <div className="flex flex-col gap-0.5">
          <span className="font-heading text-2xl font-semibold tabular-nums">
            <SenText format={lookups.format}>{debt.settled ? t.settled : t.remainingOf.replace("{remaining}", money(debt, debt.remaining)).replace("{principal}", money(debt, debt.principal))}</SenText>
          </span>
          <span className="text-sm text-muted-foreground tabular-nums"><SenText format={lookups.format}>{t.repaidOf.replace("{repaid}", money(debt, debt.repaid))}</SenText></span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t.account}</dt>
          <dd>{accountName(debt.accountAppId)}</dd>
          {debt.description && (
            <>
              <dt className="text-muted-foreground">{t.descriptionLabel}</dt>
              <dd>{debt.description}</dd>
            </>
          )}
          {debt.remarks && (
            <>
              <dt className="text-muted-foreground">{t.remarks}</dt>
              <dd>{debt.remarks}</dd>
            </>
          )}
        </dl>
        {debt.bill && <p className="text-sm text-muted-foreground">{t.billHint.replace("{name}", debt.bill.name)}</p>}
        {/* an installment's money never passes through an account, so there is nothing to record */}
        {!debt.initialTransactionAppId && !debt.bill && (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3">
            <p className="text-sm text-muted-foreground">{t.startHint}</p>
            <Button variant="outline" className="self-start" onClick={() => onRecord("start")}>
              {t.recordStart[debt.type]}
            </Button>
          </div>
        )}
        {/* the actions, then the entries last (owner 2026-12-08, audit 011) */}
        <div className="flex flex-wrap gap-2">
          {!debt.settled && <Button onClick={() => onRecord("repay")}>{t.repay}</Button>}
          <Button variant="outline" onClick={() => onRecord("more")}>
            {t.more}
          </Button>
          <Button variant="outline" onClick={onEdit}>
            {t.edit}
          </Button>
          {/* a debt such as a home loan will link to its asset once Assets is built (R3) */}
          <Button variant="outline" disabled title={t.soon}>
            {t.linkAsset}
            <span className="sr-only"> ({t.soon})</span>
          </Button>
        </div>
        <section aria-labelledby="debt-entries" className="flex flex-col gap-2">
          <h3 id="debt-entries" className="text-sm font-medium">
            {t.entries}
          </h3>
          {debt.entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noEntries}</p>
          ) : (
            <ul className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-xl border text-sm">
              {debt.entries.map((entry) => (
                <li key={entry.appId || `${entry.day}-${entry.amount}`} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="tabular-nums">{day(entry.day)}</span>
                    <span className="truncate text-xs text-muted-foreground">{accountName(entry.accountAppId)}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {entry.appId === debt.initialTransactionAppId ? (
                      <Badge variant="outline">{t.started}</Badge>
                    ) : (
                      <Badge variant={repayment(entry.income) ? "secondary" : "outline"}>{repayment(entry.income) ? t.entryRepay : t.entryMore}</Badge>
                    )}
                    <SenText format={lookups.format}>{money(debt, entry.amount)}</SenText>
                  </span>
                  {/* money the debt's way may be the money it started with, entered by hand */}
                  {entry.appId && entry.appId !== debt.initialTransactionAppId && !repayment(entry.income) && (
                    <Button variant="ghost" size="sm" onClick={() => onStart(entry.appId)}>
                      {t.setStart}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function DebtForm({ debt, lookups, text, onDone }: { debt: DebtItem | null; lookups: Lookups; text: DebtsText; onDone: () => void }) {
  const { t, common, errors } = text;
  const [name, setName] = useState(debt?.name ?? "");
  const [type, setType] = useState<DebtType>(debt?.type ?? "BORROWED");
  const [date, setDate] = useState(debt?.date ?? lookups.today);
  const [amount, setAmount] = useState<number | null>(debt?.amount ?? null);
  const [accountAppId, setAccountAppId] = useState<string | null>(debt?.accountAppId ?? null);
  const [description, setDescription] = useState(debt?.description ?? "");
  const [remarks, setRemarks] = useState(debt?.remarks ?? "");
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? errors.VALIDATION : undefined;
  const amountError = fields.amount ? t.errors.amount : undefined;
  const accounts = lookups.accounts.filter((a) => a.active || a.appId === debt?.accountAppId);

  function run(action: () => Promise<ActionResult<unknown>>, message: string) {
    startTransition(async () => {
      const saved = await action();
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: message, type: "success" });
        onDone();
      }
    });
  }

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
              {pending ? common.saving : common.save}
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
