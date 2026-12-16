"use client";

import { SenText } from "@/components/money";
import { DateField } from "@/components/date-field";
import { WholeNumberField } from "@/components/whole-number-field";
import { InfoTip, TitleWithTip } from "@/components/info-tip";
import { useEffect, useState, useTransition } from "react";
import { PlusIcon, RefreshCwIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
import { formatMoney, type NumberFormat } from "@/lib/money";
import { isGroup, treeOrder } from "@/features/categories/client";
import { EntrySheet, prefilledEntry, type FormTarget, type Lookups, type TransactionsText } from "@/features/transactions/client";
import { deleteRecurring, saveRecurring } from "./recurring.actions";
import { billSections, type BillRow } from "./recurring.board";
import { AutoPayBadge, BillCalendar, BillCards, BillTable } from "./recurring-views";
import { useDevice } from "@/components/device";
import { recurringTypes, type RecurringType } from "./recurring.rules";

// Recurring bills (docs/02-DESIGN.md §3.10): Overdue, This week, Later this month, Later, Paid this
// month and Ended. A row opens the bill: its schedule, its history (Skipped for a period before the
// latest paid one, Q54) and Edit. Pay opens the transaction form with the bill's category, account,
// amount and link, dated inside the period it pays. One layout for both devices.

const modes = ["list", "cards", "calendar"] as const;

export interface RecurringText {
  views: ViewText;
  t: Messages["recurring"];
  common: Messages["common"];
  errors: Messages["errors"];
  entry: TransactionsText;
}

export interface BillItem extends BillRow {
  name: string;
  isVariable: boolean;
  categoryAppId: string;
  accountAppId: string;
  type: RecurringType;
  interval: number;
  schedule: string | null;
  startDate: string;
  endDate: string | null;
  remindSchedule: string | null;
  debtAppId: string | null;
  remarks: string | null;
  autoPay: boolean;
  active: boolean;
}

const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));

/** Weekday 1 (Monday) to 7 in the reader's language. */
const weekdayName = (n: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, n)));

/** "every month on day 5", from the bill's schedule. */
export function scheduleText(bill: Pick<BillItem, "type" | "interval" | "schedule">, t: Messages["recurring"], locale: string): string {
  const every = bill.interval > 1 ? t.everyN[bill.type].replace("{n}", String(bill.interval)) : t.every[bill.type];
  const s = bill.schedule;
  if (!s || bill.type === "DAILY") return every;
  if (bill.type === "WEEKLY") return `${every} ${t.onWeekday.replace("{weekday}", weekdayName(Number(s), locale))}`;
  if (bill.type === "MONTHLY") return `${every} ${t.onDay.replace("{day}", s)}`;
  const [month, dayOfMonth] = s.split("-").map(Number) as [number, number];
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, dayOfMonth)));
  return `${every} ${t.onDate.replace("{date}", date)}`;
}

export function RecurringBoard({
  bills,
  debts,
  lookups,
  text,
}: {
  bills: BillItem[];
  /** Every debt, for names; `open` ones (not settled, not inactive) are offered in the form. */
  debts: { appId: string; name: string; open: boolean }[];
  lookups: Lookups;
  text: RecurringText;
}) {
  const { t } = text;
  const [open, setOpen] = useState<BillItem | null>(null);
  const [editing, setEditing] = useState<BillItem | "new" | null>(null);
  const [paying, setPaying] = useState<FormTarget | null>(null);
  const accountName = (id: string) => lookups.accounts.find((a) => a.appId === id)?.name ?? "—";
  // a bill is in its account's currency
  const money = (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) =>
    `${bill.isVariable ? "~" : ""}${formatMoney(amount, lookups.accounts.find((a) => a.appId === bill.accountAppId)?.currency ?? "IDR", lookups.format)}`;

  function pay(bill: BillItem) {
    if (!bill.payDay) return;
    setOpen(null);
    setPaying({
      kind: "copy",
      keepDate: true,
      keepLinks: true,
      title: t.payTitle,
      note: t.payNote.replace("{name}", bill.name).replace("{date}", day(bill.section === "overdue" ? bill.day! : (bill.nextDue ?? bill.payDay))),
      // paid today, whichever period it pays (owner 2026-12-08, audit 011)
      entry: prefilledEntry({
        date: lookups.today,
        person: lookups.defaultPerson,
        categoryAppId: bill.categoryAppId,
        accountAppId: bill.accountAppId,
        amount: bill.amount,
        description: bill.name,
        recurringAppId: bill.appId,
        debtAppId: bill.debtAppId,
      }),
    });
  }

  const payable = (bill: BillItem) => bill.payDay !== null && bill.section !== "paid" && bill.section !== "ended";

  // Home's Pay (?pay=<bill>) opens that bill's payment once; the parameter then goes, so Back does not repeat it
  const [linked, setLinked] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("pay");
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the link once after hydration
    setLinked(id);
    params.delete("pay");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);
  useEffect(() => {
    if (!linked) return;
    const bill = bills.find((b) => b.appId === linked);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the link opens the payment once
    setLinked(null);
    if (bill && payable(bill)) pay(bill);
    else if (bill) setOpen(bill);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pay and payable read this render's bills
  }, [linked, bills]);
  const [view, setView] = useViewMode("recurring", modes, "list");
  const groups = billSections
    .map((section) => ({
      section,
      rows: bills
        .filter((b) => b.section === section)
        .sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999") || a.name.localeCompare(b.name)),
    }))
    .filter((g) => g.rows.length > 0);

  // a computer shows the list as a table with quick actions; a phone keeps the rows (owner 2026-12-09)
  const phone = useDevice() === "phone";
  const listSection = (section: BillItem["section"], rows: BillItem[]) => {
    return (
      <section key={section} aria-labelledby={`bills-${section}`} className="flex flex-col gap-2">
        <h2 id={`bills-${section}`} className={cn("text-sm font-medium", section === "overdue" && "text-destructive")}>
          {t.sections[section]}
        </h2>
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((bill) => (
            <li key={bill.appId} className="flex items-center gap-2 pr-3">
              <button
                type="button"
                onClick={() => setOpen(bill)}
                className="flex min-h-11 min-w-0 flex-1 items-start justify-between gap-4 py-2.5 pl-4 text-left outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring rounded-l-xl"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={cn("truncate text-sm font-medium", section === "ended" && "text-muted-foreground")}>{bill.name}</span>
                    {bill.autoPay && <AutoPayBadge label={t.autoPay} />}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                    {bill.day &&
                      (section === "paid" ? t.paidOn : t.due).replace("{date}", day(bill.day))}
                    {section === "paid" && bill.nextDue && <span>· {t.next.replace("{date}", day(bill.nextDue))}</span>}
                    {section === "ended" && scheduleText(bill, t, lookups.locale)}
                    {bill.missed > 1 && <Badge variant="destructive">{t.missed.replace("{count}", String(bill.missed))}</Badge>}
                    <span>· {accountName(bill.accountAppId)}</span>
                  </span>
                </span>
                {/* the amount stays beside the name; the dates wrap under it (audit 009 #8) */}
                <span className={cn("shrink-0 text-sm whitespace-nowrap tabular-nums", section === "paid" || section === "ended" ? "text-muted-foreground" : "")}>
                  <SenText format={lookups.format}>{money(bill, bill.amount)}</SenText>
                </span>
              </button>
              {payable(bill) && (
                <Button size="sm" variant={section === "overdue" ? "default" : "outline"} onClick={() => pay(bill)} aria-label={`${t.pay} ${bill.name}`}>
                  {t.pay}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {/* one header: title, then Add and the view switch in one row (audit 009 #5) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <Button onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
          {bills.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </header>

      {bills.length === 0 ? (
        <EmptyState icon={<RefreshCwIcon />} caption={t.empty} />
      ) : (
        <>
          {view === "list" &&
            groups.map(({ section, rows }) =>
              phone ? (
                listSection(section, rows)
              ) : (
                <BillTable
                  key={section}
                  section={section}
                  rows={rows}
                  text={text}
                  money={money}
                  accountName={accountName}
                  schedule={(bill) => scheduleText(bill, t, lookups.locale)}
                  onOpen={setOpen}
                  onPay={(bill) => (payable(bill) ? () => pay(bill) : null)}
                  onEdit={setEditing}
                />
              ),
            )}
          {view === "cards" && (
            <BillCards
              groups={groups}
              text={text}
              money={money}
              accountName={accountName}
              onOpen={setOpen}
              onPay={(bill) => (payable(bill) ? () => pay(bill) : null)}
            />
          )}
          {view === "calendar" && <BillCalendar bills={bills} lookups={lookups} text={text} money={money} onOpen={setOpen} />}
        </>
      )}
      {view !== "calendar" && bills.some((b) => b.isVariable) && <p className="text-xs text-muted-foreground">{t.variable}</p>}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <BillDetail
              bill={open}
              debtName={debts.find((d) => d.appId === open.debtAppId)?.name ?? null}
              categoryName={lookups.categories.find((c) => c.appId === open.categoryAppId)?.name ?? "—"}
              accountName={accountName(open.accountAppId)}
              money={money}
              format={lookups.format}
              locale={lookups.locale}
              text={text}
              onPay={payable(open) ? () => pay(open) : null}
              onEdit={() => {
                setEditing(open);
                setOpen(null);
              }}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <Sheet open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <FormSheetContent className="sm:max-w-lg">
          {editing !== null && (
            <RecurringForm
              key={editing === "new" ? "new" : editing.appId}
              bill={editing === "new" ? null : editing}
              debts={debts}
              lookups={lookups}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <EntrySheet target={paying} onClose={() => setPaying(null)} lookups={lookups} text={text.entry} />
    </div>
  );
}

function BillDetail({
  bill,
  debtName,
  categoryName,
  accountName,
  money,
  format,
  locale,
  text,
  onPay,
  onEdit,
}: {
  bill: BillItem;
  debtName: string | null;
  categoryName: string;
  accountName: string;
  money: (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) => string;
  format: NumberFormat;
  locale: string;
  text: RecurringText;
  onPay: (() => void) | null;
  onEdit: () => void;
}) {
  const { t } = text;
  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>{bill.name}</SheetTitle>
        <SheetDescription className="tabular-nums">
          <SenText format={format}>{money(bill, bill.amount)}</SenText> · {scheduleText(bill, t, locale)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t.category}</dt>
          <dd>{categoryName}</dd>
          <dt className="text-muted-foreground">{t.account}</dt>
          <dd>{accountName}</dd>
          <dt className="text-muted-foreground">{t.startDate}</dt>
          <dd className="tabular-nums">
            {day(bill.startDate)}
            {bill.endDate && ` – ${day(bill.endDate)}`}
          </dd>
          {debtName && (
            <>
              <dt className="text-muted-foreground">{t.debt}</dt>
              <dd>{debtName}</dd>
            </>
          )}
          {bill.remarks && (
            <>
              <dt className="text-muted-foreground">{t.remarks}</dt>
              <dd>{bill.remarks}</dd>
            </>
          )}
        </dl>
        {/* the actions come before the history (owner 2026-12-08, audit 011) */}
        <div className="flex flex-wrap gap-2">
          {onPay && <Button onClick={onPay}>{t.payTitle}</Button>}
          <Button variant="outline" onClick={onEdit}>
            {t.edit}
          </Button>
        </div>
        <section aria-labelledby="bill-history" className="flex flex-col gap-2">
          <h3 id="bill-history" className="text-sm font-medium">
            {t.history}
          </h3>
          {bill.history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noHistory}</p>
          ) : (
            <ul className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-xl border text-sm">
              {bill.history.map((period) => (
                <li key={period.due} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col tabular-nums">
                    <span className="whitespace-nowrap">{t.due.replace("{date}", day(period.due))}</span>
                    {period.paidDay && (
                      <span className="text-xs whitespace-nowrap text-muted-foreground">
                        {t.paidOn.replace("{date}", day(period.paidDay))} · <SenText format={format}>{money({ ...bill, isVariable: false }, period.paidAmount ?? 0)}</SenText>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={period.status === "OVERDUE" ? "destructive" : period.status === "PAID" ? "secondary" : "outline"}>{t.status[period.status]}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function RecurringForm({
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
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? errors.VALIDATION : undefined;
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
              {pending ? common.saving : common.save}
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
