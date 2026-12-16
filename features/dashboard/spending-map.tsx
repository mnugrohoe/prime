"use client";

import { SenText } from "@/components/money";
import { useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { ChartTable } from "@/components/chart-table";
import { FormSheetContent } from "@/components/device";
import { Button } from "@/components/ui/button";
import { Sheet, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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
// large). A budget gone over turns the bar red with a warning sign. The first eight show, then "Show all".
// A tap opens the detail in a sheet (bottom on a phone, right on a computer) with the budget's bar and, for a
// group, its subcategories. The ⋮ under the list has the numbers as a table.

type SpendingText = Messages["dashboard"]["spending"];

/** Rows shown before "Show all". */
const FIRST = 8;

export function SpendingMap({
  rows,
  format,
  locale,
  text,
  tableLabel,
  pace,
}: {
  rows: SpendRow[];
  format: NumberFormat;
  locale: string;
  text: SpendingText;
  /** "Show details", the table's menu item. */
  tableLabel: string;
  /** Today's share of the month, 0 to 1: the pace mark on a budget's bar. */
  pace: number;
}) {
  const [open, setOpen] = useState<SpendRow | null>(null);
  const [all, setAll] = useState(false);
  const spentRows = rows.filter((r) => r.spent > 0).sort((a, b) => b.spent - a.spent);
  const untouched = rows.filter((r) => r.spent <= 0);
  const total = spentRows.reduce((sum, r) => sum + r.spent, 0);
  const largest = Math.max(1, ...spentRows.map((r) => r.spent));
  const pct = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const share = (part: number, whole: number) => pct.format(whole > 0 ? part / whole : 0);
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  const icon = (row: SpendRow) => (isCategoryIcon(row.icon) ? row.icon : "tag");
  const over = (row: SpendRow) => row.budget !== null && row.spent > row.budget;
  const budgetLine = (row: SpendRow) => text.meter.replace("{spent}", idr(row.spent)).replace("{budget}", idr(row.budget ?? 0));
  const shown = all ? spentRows : spentRows.slice(0, FIRST);

  return (
    <div className="flex flex-col gap-2">
      {spentRows.length > 0 && (
        <ul className="-mx-2 flex flex-col">
          {shown.map((row) => {
            const summary = [row.name, idr(row.spent), share(row.spent, total), ...(over(row) ? [text.overBudget] : [])].join(", ");
            return (
              <li key={row.key}>
                <button
                  type="button"
                  onClick={() => setOpen(row)}
                  aria-haspopup="dialog"
                  aria-label={summary}
                  className="flex min-h-11 w-full cursor-pointer flex-col gap-1.5 rounded-lg px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden className="flex w-full items-center gap-2 text-sm">
                    <span className={cn("shrink-0 text-muted-foreground [&_svg]:size-4", over(row) && "text-destructive")}>
                      {over(row) ? <TriangleAlertIcon /> : <IconByName name={icon(row)} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                    <span className={cn("shrink-0 font-semibold whitespace-nowrap tabular-nums", over(row) && "text-destructive")}>
                      {formatMoneyShort(row.spent, "IDR", format, locale)}
                    </span>
                    <span className="w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{share(row.spent, total)}</span>
                  </span>
                  <span aria-hidden className="block h-2 w-full overflow-hidden rounded-full bg-muted">
                    <span
                      className={cn("block h-full rounded-full", over(row) ? "bg-destructive" : "bg-chart-1")}
                      style={{ width: `${Math.max(2, (row.spent / largest) * 100)}%` }}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {spentRows.length > FIRST && (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? text.showFewer : text.showAll.replace("{count}", String(spentRows.length))}
        </Button>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs text-muted-foreground">
          {untouched.length > 0 && `${text.untouched} ${untouched.map((r) => r.name).join(", ")}`}
        </p>
        <ChartTable
          label={tableLabel}
          title={text.title}
          columns={[text.category, text.spent, text.share, text.budget]}
          rows={rows.map((r) => [r.name, idr(r.spent), share(r.spent, total), r.budget === null ? "—" : idr(r.budget)])}
          format={idr}
        />
      </div>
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
