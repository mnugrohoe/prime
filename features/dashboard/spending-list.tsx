"use client";

import { useState } from "react";
import { ChevronRightIcon, EllipsisIcon } from "lucide-react";
import { FormSheetContent, useDevice } from "@/components/device";
import { Sheet, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, formatMoneyShort, type NumberFormat } from "@/lib/money";
import { cn } from "cn";
import { BudgetMeter } from "@/features/budgets/client";
import { IconByName, isCategoryIcon } from "@/features/categories/client";
import type { SpendRow } from "./dashboard-cards";

// Spending by category, clean (owner 2026-12-08, DESIGN.md §5 Clean screens): a row is the name, what was
// spent and one bar; the budget's end is the mark on the bar. A row with more to say (a budget, or the
// subcategories it adds up) is a button that opens that detail in a sheet, bottom on a phone, right on a
// computer, instead of printing it under every row. Owner 2026-12-08 (audit 011): each row shows its share
// of the month's spending, and in the sheet each subcategory its share of the group. A row with a budget
// draws the Budget page's bar (owner 2026-12-09: the two charts differed): spent against its own budget,
// darker past it, with the month's pace; a row without one, its spending against the largest row.
// On a phone (owner 2026-12-10) the name keeps the top line to itself, and the amount, shortened (3,8 jt),
// and the share sit smaller under the bar's right end.

type SpendingText = Messages["dashboard"]["spending"];

export function SpendingList({
  rows,
  other,
  format,
  locale,
  text,
  pace,
}: {
  rows: SpendRow[];
  other: number;
  format: NumberFormat;
  locale: string;
  text: SpendingText;
  /** Today's share of the month, 0 to 1: the pace mark on a budget's bar. */
  pace: number;
}) {
  const [open, setOpen] = useState<SpendRow | null>(null);
  const phone = useDevice() === "phone";
  const total = rows.reduce((sum, r) => sum + r.spent, 0) + other;
  const pct = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const share = (part: number, whole: number) => pct.format(whole > 0 ? part / whole : 0);
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  const max = Math.max(1, other, ...rows.map((r) => Math.max(r.spent, r.budget ?? 0)));
  const all: SpendRow[] = other > 0 ? [...rows, { key: "other", name: text.other, spent: other, budget: null }] : rows;
  return (
    <>
      <ul className="flex flex-col gap-1">
        {all.map((row) => {
          const over = row.budget !== null && row.spent > row.budget;
          const detail = row.budget !== null || (row.parts?.length ?? 0) > 0;
          const amounts = (
            <>
              <span className={cn("whitespace-nowrap tabular-nums", over && "text-destructive")}>
                {phone ? formatMoneyShort(row.spent, "IDR", format, locale) : idr(row.spent)}
              </span>
              <span className={cn("text-right text-xs text-muted-foreground tabular-nums", phone ? "w-11" : "w-12")}>{share(row.spent, total)}</span>
            </>
          );
          // the icon is a tile the height of the lines, the name over the bar (owner 2026-12-10)
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  phone ? "row-span-3" : "row-span-2",
                  "flex size-10 items-center justify-center rounded-lg bg-muted [&_svg]:size-5",
                  row.key === "other" && "text-muted-foreground",
                )}
              >
                {row.key === "other" ? <EllipsisIcon /> : <IconByName name={isCategoryIcon(row.icon) ? row.icon : "tag"} />}
              </span>
              <span className="flex min-w-0 items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0 truncate font-medium", row.key === "other" && "text-muted-foreground")}>{row.name}</span>
                {phone ? (
                  detail && <ChevronRightIcon aria-hidden className="size-4 shrink-0 self-center text-muted-foreground" />
                ) : (
                  <span className="flex shrink-0 items-center gap-1">
                    {amounts}
                    {detail && <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground" />}
                  </span>
                )}
              </span>
              {row.budget !== null ? (
                <BudgetMeter
                  spent={row.spent}
                  budget={row.budget}
                  pace={pace}
                  label={row.name}
                  valueText={text.meter.replace("{spent}", idr(row.spent)).replace("{budget}", idr(row.budget))}
                />
              ) : (
                <span aria-hidden className="relative block h-2 rounded-full bg-muted">
                  <span
                    className={cn("block h-full rounded-full", row.key === "other" ? "bg-muted-foreground/40" : "bg-primary")}
                    style={{ width: `${(row.spent / max) * 100}%` }}
                  />
                </span>
              )}
              {phone && <span className="col-start-2 flex items-baseline justify-end gap-1 text-xs">{amounts}</span>}
            </>
          );
          return (
            <li key={row.key}>
              {detail ? (
                <button
                  type="button"
                  onClick={() => setOpen(row)}
                  aria-haspopup="dialog"
                  className="grid min-h-11 w-full cursor-pointer grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {body}
                </button>
              ) : (
                <div className="grid min-h-11 grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 px-2 py-1.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.name}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4 pb-6">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className={cn("font-heading text-2xl font-semibold whitespace-nowrap tabular-nums", open.budget !== null && open.spent > open.budget && "text-destructive")}>
                    {idr(open.spent)}
                  </span>
                  {open.budget !== null && <span className="text-sm text-muted-foreground tabular-nums">{text.of.replace("{budget}", idr(open.budget))}</span>}
                </p>
                {open.parts && open.parts.length > 0 && (
                  <ul aria-label={text.partsOf.replace("{name}", open.name)} className="flex flex-col divide-y rounded-xl border">
                    {open.parts.map((part) => (
                      <li key={part.key} className="flex min-h-11 items-center justify-between gap-4 px-3 py-2 text-sm">
                        <span className="min-w-0 truncate">{part.key === open.key ? text.direct : part.name}</span>
                        <span className="flex items-center gap-2">
                          <span className="whitespace-nowrap tabular-nums">{idr(part.spent)}</span>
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
    </>
  );
}

