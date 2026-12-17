"use client";

import { SenText } from "@/components/money";
import { useState } from "react";
import { ChevronRightIcon, TriangleAlertIcon } from "lucide-react";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, formatMoneyShort, type NumberFormat } from "@/lib/money";
import { cn } from "cn";
import { BudgetMeter } from "@/features/budgets/client";
import { IconByName, isCategoryIcon } from "@/features/categories/client";
import type { SpendRow } from "./dashboard-cards";

// Spending by category as a sorted bar list (2026-12-17, replacing the treemap of 2026-12-14 with the owner's
// leave: length is read faster and more surely than area, and a row has room for the whole name). One row per
// category spent on, every one (owner, 2026-12-14: no "Other"), largest first: icon and name, short amount
// and share, and under them a bar whose length is the spending against the largest category, so the order and
// the gaps show at a glance (the owner's 2026-12-14 note on the old budget bars: it was hard to see which is
// large). A budget gone over turns the bar red with a warning sign. The card shows the first eight; "See all"
// in its title opens every bar and a table with each group's subcategories (owner 2026-12-17). A tap on a
// row of the card opens its detail in a sheet (bottom on a phone, right on a computer).

type SpendingText = Messages["dashboard"]["spending"];

/** Rows the card shows; "See all" has the rest. */
const FIRST = 8;

const largestFirst = (rows: SpendRow[]) => rows.filter((r) => r.spent > 0).sort((a, b) => b.spent - a.spent);
const over = (row: SpendRow) => row.budget !== null && row.spent > row.budget;

function sharesIn(locale: string) {
  const pct = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  return (part: number, whole: number) => pct.format(whole > 0 ? part / whole : 0);
}

interface Shared {
  rows: SpendRow[];
  format: NumberFormat;
  locale: string;
  text: SpendingText;
}

/** One bar per category, largest first. With `onOpen` a row is a button to its detail. */
function SpendBars({ rows, limit, format, locale, text, onOpen }: Shared & { limit?: number; onOpen?: (row: SpendRow) => void }) {
  const spent = largestFirst(rows);
  const total = spent.reduce((sum, r) => sum + r.spent, 0);
  const largest = Math.max(1, ...spent.map((r) => r.spent));
  const share = sharesIn(locale);
  if (spent.length === 0) return null;
  return (
    <ul className="-mx-2 flex flex-col">
      {spent.slice(0, limit).map((row) => {
        const summary = [row.name, formatMoney(row.spent, "IDR", format), share(row.spent, total), ...(over(row) ? [text.overBudget] : [])].join(", ");
        const bar = (
          <>
            <span aria-hidden className="flex w-full items-center gap-2 text-sm">
              <span className={cn("shrink-0 text-muted-foreground [&_svg]:size-4", over(row) && "text-destructive")}>
                {over(row) ? <TriangleAlertIcon /> : <IconByName name={isCategoryIcon(row.icon) ? row.icon : "tag"} />}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
              <span className={cn("shrink-0 font-semibold whitespace-nowrap tabular-nums", over(row) && "text-destructive")}>
                {formatMoneyShort(row.spent, "IDR", format, locale)}
              </span>
              <span className="w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{share(row.spent, total)}</span>
            </span>
            <span aria-hidden className="block h-2 w-full overflow-hidden rounded-full bg-muted">
              <span className={cn("block h-full rounded-full", over(row) ? "bg-destructive" : "bg-chart-1")} style={{ width: `${Math.max(2, (row.spent / largest) * 100)}%` }} />
            </span>
          </>
        );
        const box = "flex min-h-11 w-full flex-col gap-1.5 px-2 py-2 text-left";
        return (
          <li key={row.key}>
            {onOpen ? (
              <button
                type="button"
                onClick={() => onOpen(row)}
                aria-haspopup="dialog"
                aria-label={summary}
                className={cn(box, "cursor-pointer rounded-lg outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring")}
              >
                {bar}
              </button>
            ) : (
              <div className={box}>
                <span className="sr-only">{summary}</span>
                {bar}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "See all" in the card's title: every category's bar, then the numbers with each group's subcategories. */
export function SpendingAll({ rows, format, locale, text, label }: Shared & { label: string }) {
  const spent = largestFirst(rows);
  const total = spent.reduce((sum, r) => sum + r.spent, 0);
  const share = sharesIn(locale);
  const amount = (value: number) => (
    <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>
  );
  return (
    <Sheet>
      <SheetTrigger className="-my-2 flex min-h-11 shrink-0 cursor-pointer items-center gap-0.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {label}
        <ChevronRightIcon className="size-4" />
      </SheetTrigger>
      <FormSheetContent className="sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{text.title}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-6">
          <SpendBars rows={rows} format={format} locale={locale} text={text} />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{text.category}</TableHead>
                <TableHead className="text-right">{text.spent}</TableHead>
                <TableHead className="text-right">{text.share}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...spent, ...rows.filter((r) => r.spent <= 0)].flatMap((row) => [
                <TableRow key={row.key}>
                  <TableCell className="font-medium whitespace-normal">{row.name}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", over(row) && "text-destructive")}>
                    <span className="block font-medium">{amount(row.spent)}</span>
                    {row.budget !== null && (
                      <span className="block text-xs text-muted-foreground">
                        <SenText format={format}>{text.of.replace("{budget}", formatMoney(row.budget, "IDR", format))}</SenText>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">{share(row.spent, total)}</TableCell>
                </TableRow>,
                ...(row.parts ?? []).map((part) => (
                  <TableRow key={`${row.key}/${part.key}`} className="text-muted-foreground">
                    <TableCell className="pl-6 whitespace-normal">{part.key === row.key ? text.direct : part.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{amount(part.spent)}</TableCell>
                    <TableCell className="text-right text-xs tabular-nums">{share(part.spent, total)}</TableCell>
                  </TableRow>
                )),
              ])}
            </TableBody>
          </Table>
        </div>
      </FormSheetContent>
    </Sheet>
  );
}

export function SpendingMap({
  rows,
  format,
  locale,
  text,
  pace,
}: Shared & {
  /** Today's share of the month, 0 to 1: the pace mark on a budget's bar. */
  pace: number;
}) {
  const [open, setOpen] = useState<SpendRow | null>(null);
  const untouched = rows.filter((r) => r.spent <= 0);
  const total = largestFirst(rows).reduce((sum, r) => sum + r.spent, 0);
  const share = sharesIn(locale);
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  const budgetLine = (row: SpendRow) => text.meter.replace("{spent}", idr(row.spent)).replace("{budget}", idr(row.budget ?? 0));

  return (
    <div className="flex flex-col gap-2">
      <SpendBars rows={rows} limit={FIRST} format={format} locale={locale} text={text} onOpen={setOpen} />
      {untouched.length > 0 && <p className="text-xs text-muted-foreground">{`${text.untouched} ${untouched.map((r) => r.name).join(", ")}`}</p>}
      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.name}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4 pb-6">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className={cn("font-heading text-2xl font-semibold whitespace-nowrap tabular-nums", over(open) && "text-destructive")}><SenText format={format}>{idr(open.spent)}</SenText></span>
                  {open.budget !== null && <span className="text-sm text-muted-foreground tabular-nums"><SenText format={format}>{text.of.replace("{budget}", idr(open.budget))}</SenText></span>}
                  <span className="text-sm text-muted-foreground tabular-nums">· {share(open.spent, total)}</span>
                </p>
                {open.budget !== null && <BudgetMeter spent={open.spent} budget={open.budget} pace={pace} label={open.name} valueText={budgetLine(open)} />}
                {open.parts && open.parts.length > 0 && (
                  <ul aria-label={text.partsOf.replace("{name}", open.name)} className="flex flex-col divide-y rounded-xl border">
                    {open.parts.map((part) => (
                      <li key={part.key} className="flex min-h-11 items-center justify-between gap-4 px-3 py-2 text-sm">
                        <span className="min-w-0 truncate">{part.key === open.key ? text.direct : part.name}</span>
                        <span className="flex items-center gap-2">
                          <span className="whitespace-nowrap tabular-nums"><SenText format={format}>{idr(part.spent)}</SenText></span>
                          <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">{share(part.spent, open.spent)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}
