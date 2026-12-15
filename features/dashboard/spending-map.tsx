"use client";

import { SenText } from "@/components/money";
import { useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { ChartTable } from "@/components/chart-table";
import { FormSheetContent, useDevice } from "@/components/device";
import { Sheet, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, formatMoneyShort, type NumberFormat } from "@/lib/money";
import { cn } from "cn";
import { BudgetMeter } from "@/features/budgets/client";
import { IconByName, isCategoryIcon } from "@/features/categories/client";
import type { SpendRow } from "./dashboard-cards";
import { treemap } from "./dashboard.rules";

// Spending by category as a treemap (owner, 2026-12-14: with bars it was hard to see which is large and
// which is not): a tile per category, every one (owner, 2026-12-14: no "Other"), its area and its depth of
// teal the spending; a very small one is drawn a little larger so it can be seen and tapped. A tile names what it
// has room for; hover or focus shows the rest, and a tap opens the detail in a sheet (bottom on a phone,
// right on a computer) with the budget's bar and, for a group, its subcategories. A budget gone over is
// a ring and a warning sign. The ⋮ under the map has the numbers as a table.

type SpendingText = Messages["dashboard"]["spending"];

/** The map's height and its width over that height on each device; taller once there are many tiles. */
const SIZE = {
  phone: { few: { height: "h-72", ratio: 1.1 }, many: { height: "h-96", ratio: 0.85 } },
  desktop: { few: { height: "h-80", ratio: 2.2 }, many: { height: "h-96", ratio: 1.85 } },
};
/** More tiles than this make the map taller. */
const MANY = 8;
/** The least share of the map a tile is drawn with; the numbers on it stay the real ones. */
const MIN_SHARE = 0.025;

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
  const phone = useDevice() === "phone";
  const spentRows = rows.filter((r) => r.spent > 0);
  const untouched = rows.filter((r) => r.spent <= 0);
  const total = spentRows.reduce((sum, r) => sum + r.spent, 0);
  const largest = Math.max(1, ...spentRows.map((r) => r.spent));
  const pct = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const share = (part: number, whole: number) => pct.format(whole > 0 ? part / whole : 0);
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  const size = SIZE[phone ? "phone" : "desktop"][spentRows.length > MANY ? "many" : "few"];
  const boxes = treemap(spentRows.map((r) => r.spent), size.ratio, MIN_SHARE);
  const icon = (row: SpendRow) => (isCategoryIcon(row.icon) ? row.icon : "tag");
  const over = (row: SpendRow) => row.budget !== null && row.spent > row.budget;
  const budgetLine = (row: SpendRow) => text.meter.replace("{spent}", idr(row.spent)).replace("{budget}", idr(row.budget ?? 0));

  return (
    <div className="flex flex-col gap-2">
      {spentRows.length > 0 && (
        <ul className={cn("relative -m-px", size.height)}>
          {spentRows.map((row, i) => {
            const box = boxes[i]!;
            const summary = [row.name, idr(row.spent), share(row.spent, total), ...(over(row) ? [text.overBudget] : [])].join(", ");
            return (
              <li key={row.key} className="absolute p-px" style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%` }}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={() => setOpen(row)}
                        aria-haspopup="dialog"
                        aria-label={summary}
                        className={cn(
                          "block size-full cursor-pointer overflow-hidden rounded-md text-left text-foreground outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset dark:hover:brightness-110",
                          over(row) && "ring-2 ring-destructive ring-inset",
                        )}
                        // one hue, deeper for more; never so deep that the text on it is hard to read
                        style={{ background: `color-mix(in oklab, var(--chart-1) ${Math.round(14 + 24 * (row.spent / largest))}%, var(--card))` }}
                      />
                    }
                  >
                    <span aria-hidden className="relative block size-full [container-type:size]">
                      {/* too small for a name: the icon alone, so the tile can still be told apart */}
                      <span className={cn("absolute inset-0 flex items-center justify-center [&_svg]:size-3.5 [@container(min-width:3.5rem)_and_(min-height:2rem)]:hidden", over(row) && "text-destructive")}>
                        <IconByName name={icon(row)} />
                      </span>
                      <span className="flex size-full flex-col gap-0.5 p-1.5">
                        <span className="hidden items-center gap-1 [@container(min-width:3.5rem)_and_(min-height:2rem)]:flex">
                          {over(row) && <TriangleAlertIcon className="size-3.5 shrink-0 text-destructive" />}
                          <span className="hidden shrink-0 [&_svg]:size-3.5 [@container(min-width:8rem)]:block">
                            <IconByName name={icon(row)} />
                          </span>
                          <span className="truncate text-xs font-medium">{row.name}</span>
                        </span>
                        <span className="hidden truncate text-sm font-semibold tabular-nums [@container(min-width:4.5rem)_and_(min-height:3.5rem)]:block">
                          {formatMoneyShort(row.spent, "IDR", format, locale)}
                        </span>
                        <span className="hidden text-xs tabular-nums [@container(min-width:3.5rem)_and_(min-height:4.75rem)]:block">{share(row.spent, total)}</span>
                      </span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{row.name}</span>
                      <span className="tabular-nums"><SenText format={format}>{`${idr(row.spent)} · ${share(row.spent, total)}`}</SenText></span>
                      {row.budget !== null && <span className="tabular-nums">{budgetLine(row)}</span>}
                      {over(row) && <span>{text.overBudget}</span>}
                    </span>
                  </TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ul>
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
