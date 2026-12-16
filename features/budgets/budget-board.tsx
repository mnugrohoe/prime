"use client";

import { SenText } from "@/components/money";
import { TitleWithTip } from "@/components/info-tip";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, TargetIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch, type ViewText } from "@/components/view-switch";
import { IconByName } from "@/features/categories/client";
import { FlowChart } from "@/features/accounts/client";
import type { ActionResult } from "@/lib/action-result";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { deleteBudget, saveBudget } from "./budget.actions";
import { shiftMonthKey } from "./budget.rules";
import { BudgetMeter } from "./budget-meter";

// Budget (docs/02-DESIGN.md §3.16): the month's budgeted categories, each with a bar of what it spent
// of its budget, then the budget lines. One layout for both devices: rows stack on a phone.

const modes = ["list", "cards", "graph"] as const;

export interface BudgetText {
  views: ViewText;
  charts: Messages["accounts"]["charts"];
  t: Messages["budget"];
  common: Messages["common"];
  errors: Messages["errors"];
}

interface Row {
  categoryAppId: string;
  name: string;
  /** The category's lucide icon name. */
  icon: string;
  isGroup: boolean;
  budget: number;
  spent: number;
  /** The category and, for a group, its children: what the row's spending is made of. */
  categoryIds: string[];
}

interface Line {
  appId: string;
  categoryAppId: string;
  name: string;
  amountIdr: number;
  start: string;
  end: string | null;
}

interface CategoryChoice {
  appId: string;
  name: string;
  parent: string | null;
}

const monthName = (key: string, locale: string, month: "long" | "short" = "long") =>
  new Intl.DateTimeFormat(locale, { month, year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

/** The last day of a `yyyy-MM` month, `yyyy-MM-dd`. */
const lastDay = (key: string) => {
  const [year, month] = key.split("-").map(Number) as [number, number];
  return `${key}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")}`;
};

export function BudgetBoard({
  monthKey,
  todayKey,
  day,
  rows,
  lines,
  history,
  categories,
  format,
  locale,
  path,
  transactionsPath,
  text,
}: {
  monthKey: string;
  todayKey: string;
  /** Today's day of the month: the pace mark on this month's bars. */
  day: number;
  rows: Row[];
  lines: Line[];
  /** The six months up to this one: the budgets (in) and what their categories spent (out), for the graph. */
  history: { month: string; in: number; out: number }[];
  categories: CategoryChoice[];
  format: NumberFormat;
  /** Intl locale. */
  locale: string;
  /** The page's address with the locale, for the month links. */
  path: string;
  transactionsPath: string;
  text: BudgetText;
}) {
  const { t } = text;
  const [editing, setEditing] = useState<Line | "new" | null>(null);
  const [view, setView] = useViewMode("budget", modes, "list");
  const [opened, setOpened] = useState<Row | null>(null);
  const money = (amount: number) => formatMoney(amount, "IDR", format);
  const total = rows.reduce((sum, r) => ({ budget: sum.budget + r.budget, spent: sum.spent + r.spent }), { budget: 0, spent: 0 });
  const [year, month] = monthKey.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // the pace mark only means something in the month that is running
  const pace = monthKey === todayKey ? day / days : null;
  const [from, to] = [`${monthKey}-01`, lastDay(monthKey)];
  /** The budget line behind a row in this month: the latest started. */
  const lineOf = (row: Row) =>
    lines.filter((l) => l.categoryAppId === row.categoryAppId && l.start <= to && (!l.end || l.end >= from)).sort((a, b) => b.start.localeCompare(a.start) || b.appId.localeCompare(a.appId))[0];
  // the whole row opens it, over the content so the meter stays a meter for a screen reader
  const open = (row: Row) => (
    <button
      type="button"
      aria-label={row.name}
      onClick={() => setOpened(row)}
      className="absolute inset-0 cursor-pointer rounded-lg outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    />
  );

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <TitleWithTip
          title={t.title}
          tip={
            <>
              <p>{t.description}</p>
              <p>{t.groupHint}</p>
            </>
          }
          aboutLabel={text.common.aboutTip.replace("{title}", t.title)}
          className="font-heading text-xl font-semibold"
        />
        <Button onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t.title} className="flex flex-wrap items-center gap-2">
          <Link href={`${path}?month=${shiftMonthKey(monthKey, -1)}`} aria-label={t.prevMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeftIcon />
          </Link>
          <h2 className="min-w-40 text-center font-heading text-base font-semibold" aria-live="polite">
            {monthName(monthKey, locale)}
          </h2>
          <Link href={`${path}?month=${shiftMonthKey(monthKey, 1)}`} aria-label={t.nextMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRightIcon />
          </Link>
          {/* keeps its place in the running month, so the row never grows or wraps (audit 013 B4) */}
          {monthKey === todayKey ? (
            <span aria-hidden className={cn(buttonVariants({ variant: "ghost" }), "invisible")}>
              {t.thisMonth}
            </span>
          ) : (
            <Link href={path} className={buttonVariants({ variant: "ghost" })}>
              {t.thisMonth}
            </Link>
          )}
        </nav>
        <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />
      </div>

      {view === "graph" ? (
        <section aria-labelledby="budget-graph" className="flex flex-col gap-3 rounded-xl border p-4">
          <TitleWithTip as="h2" id="budget-graph" title={t.graph.title} tip={t.graph.hint} aboutLabel={text.common.aboutTip.replace("{title}", t.graph.title)} className="font-heading text-base font-semibold" />
          <FlowChart points={history} currency="IDR" format={format} locale={locale} text={text.charts} labels={{ in: t.graph.budget, out: t.graph.spent }} />
        </section>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<TargetIcon />}
          caption={t.empty}
          action={
            <Button onClick={() => setEditing("new")}>
              <PlusIcon /> {t.add}
            </Button>
          }
        />
      ) : (
        <section aria-labelledby="budget-month" className="flex flex-col gap-3">
          <h2 id="budget-month" className="sr-only">
            {monthName(monthKey, locale)}
          </h2>
          <div className="flex flex-col gap-1 rounded-xl border p-4">
            <span className="text-sm text-muted-foreground">{t.total}</span>
            {/* what was spent leads; the budget is its context, in the language's own order (audit 009 #4) */}
            <p className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
              {t.spentOf.split(/({spent}|{budget})/).map((part, i) =>
                part === "{spent}" ? (
                  <span key={i} className="font-heading text-2xl font-semibold whitespace-nowrap">
                    <SenText format={format}>{money(total.spent)}</SenText>
                  </span>
                ) : part === "{budget}" ? (
                  <span key={i} className="text-sm whitespace-nowrap text-muted-foreground">
                    <SenText format={format}>{money(total.budget)}</SenText>
                  </span>
                ) : part.trim() ? (
                  <span key={i} className="text-sm text-muted-foreground">
                    {part.trim()}
                  </span>
                ) : null,
              )}
            </p>
            <BudgetMeter className="my-1.5" spent={total.spent} budget={total.budget} pace={pace} label={t.total} valueText={usedText(t, total)} />
            <span className={cn("text-sm tabular-nums", total.spent > total.budget ? "text-destructive" : "text-muted-foreground")}>
              <SenText format={format}>{total.spent > total.budget ? t.overBy.replace("{amount}", money(total.spent - total.budget)) : t.left.replace("{amount}", money(total.budget - total.spent))}</SenText>
            </span>
          </div>
          {view === "cards" ? (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((row) => {
                const over = row.spent > row.budget;
                return (
                  <li key={row.categoryAppId} className="relative flex flex-col gap-1 rounded-xl border bg-card p-4">
                    <span className="flex items-center justify-between gap-2 text-sm font-medium">
                      <span className="flex min-w-0 items-center gap-2">
                        <span aria-hidden className="shrink-0 [&_svg]:size-[1.1em]">
                          <IconByName name={row.icon} />
                        </span>
                        <span className="truncate">{row.name}</span>
                      </span>
                      {over && <Badge variant="destructive">{t.over}</Badge>}
                    </span>
                    <span className={cn("font-heading text-2xl font-semibold tabular-nums", over && "text-destructive")}>
                      {Math.round((row.spent / row.budget) * 100)}%
                    </span>
                    <BudgetMeter className="my-1.5" spent={row.spent} budget={row.budget} pace={pace} label={row.name} valueText={usedText(t, row)} />
                    <span className="text-sm text-muted-foreground tabular-nums">
                      <SenText format={format}>{t.spentOf.replace("{spent}", money(row.spent)).replace("{budget}", money(row.budget))}</SenText>
                    </span>
                    <span className={cn("text-xs tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>
                      <SenText format={format}>{over ? t.overBy.replace("{amount}", money(row.spent - row.budget)) : t.left.replace("{amount}", money(row.budget - row.spent))}</SenText>
                    </span>
                    {open(row)}
                  </li>
                );
              })}
            </ul>
          ) : (
            // one column on a phone; on a computer the rows flow into as many columns as the width holds
            // (owner 2026-12-08, audit 011: one full-width column felt stretched)
            <ul className="grid gap-x-6 overflow-hidden rounded-xl border px-4 md:grid-cols-2 2xl:grid-cols-3">
              {rows.map((row) => {
                const over = row.spent > row.budget;
                const percent = Math.round((row.spent / row.budget) * 100);
                return (
                  // the icon is a tile down the row's lines, the name over the bar (owner 2026-12-10)
                  <li key={row.categoryAppId} className="relative -mt-px grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 border-t py-3">
                    <span aria-hidden className="row-span-3 flex size-10 items-center justify-center self-center rounded-lg bg-muted [&_svg]:size-5">
                      <IconByName name={row.icon} />
                    </span>
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <span className="truncate">{row.name}</span>
                      {over && <Badge variant="destructive">{t.over}</Badge>}
                    </span>
                    <span className={cn("text-right text-sm tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>{percent}%</span>
                    <div className="col-span-2">
                      <BudgetMeter className="my-1.5" spent={row.spent} budget={row.budget} pace={pace} label={row.name} valueText={usedText(t, row)} />
                    </div>
                    <span className="col-span-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
                      <span><SenText format={format}>{t.spentOf.replace("{spent}", money(row.spent)).replace("{budget}", money(row.budget))}</SenText></span>
                      <span className={cn("font-medium", over ? "text-destructive" : "text-foreground")}>
                        <SenText format={format}>{over ? t.overBy.replace("{amount}", money(row.spent - row.budget)) : t.left.replace("{amount}", money(row.budget - row.spent))}</SenText>
                      </span>
                    </span>
                    {open(row)}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="budget-lines" className="flex flex-col gap-2">
        {/* Add sits on top of the lines it adds to (owner 2026-12-08, audit 011) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TitleWithTip as="h2" id="budget-lines" title={t.lines} tip={t.linesHint} aboutLabel={text.common.aboutTip.replace("{title}", t.lines)} className="font-heading text-base font-semibold" />
          <Button variant="outline" onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
        {lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noLines}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {lines.map((line) => (
              <li key={line.appId}>
                <button
                  type="button"
                  onClick={() => setEditing(line)}
                  className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{line.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {line.end
                        ? t.runs.replace("{start}", monthName(line.start.slice(0, 7), locale, "short")).replace("{end}", monthName(line.end.slice(0, 7), locale, "short"))
                        : t.openEnded.replace("{start}", monthName(line.start.slice(0, 7), locale, "short"))}
                    </span>
                  </span>
                  <span className="text-sm tabular-nums"><SenText format={format}>{money(line.amountIdr)}</SenText></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={opened !== null} onOpenChange={(value) => !value && setOpened(null)}>
        <FormSheetContent className="sm:max-w-md">
          {opened !== null && (
            <>
              <SheetHeader>
                <SheetTitle>{opened.name}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-6 tabular-nums">
                <span className={cn("font-heading text-2xl font-semibold", opened.spent > opened.budget && "text-destructive")}>
                  <SenText format={format}>{opened.spent > opened.budget ? t.overBy.replace("{amount}", money(opened.spent - opened.budget)) : t.left.replace("{amount}", money(opened.budget - opened.spent))}</SenText>
                </span>
                <BudgetMeter className="my-1.5" spent={opened.spent} budget={opened.budget} pace={pace} label={opened.name} valueText={usedText(t, opened)} />
                <span className="text-sm text-muted-foreground"><SenText format={format}>{t.spentOf.replace("{spent}", money(opened.spent)).replace("{budget}", money(opened.budget))}</SenText></span>
              </div>
              <SheetFooter>
                <Link href={`${transactionsPath}?categories=${opened.categoryIds.join(",")}&from=${from}&to=${to}`} className={buttonVariants()}>
                  {t.seeTransactions}
                </Link>
                {lineOf(opened) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditing(lineOf(opened)!);
                      setOpened(null);
                    }}
                  >
                    {t.edit}
                  </Button>
                )}
              </SheetFooter>
            </>
          )}
        </FormSheetContent>
      </Sheet>

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <BudgetForm
              key={editing === "new" ? "new" : editing.appId}
              line={editing === "new" ? null : editing}
              monthKey={monthKey}
              categories={categories}
              format={format}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

function usedText(t: Messages["budget"], row: { spent: number; budget: number }) {
  return t.used.replace("{percent}", String(Math.round((row.spent / row.budget) * 100)));
}

function BudgetForm({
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
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const categoryError = fields.categoryAppId ? t.errors.category : undefined;
  const amountError = fields.amountIdr ? t.errors.amount : undefined;
  const orderError = fields.endDate || fields.startDate ? t.errors.order : undefined;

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
              {pending ? common.saving : common.save}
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
