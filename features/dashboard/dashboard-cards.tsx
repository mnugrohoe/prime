import Link from "next/link";
import { CalendarClockIcon, CircleCheckIcon, CreditCardIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Money } from "@/components/money";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { cn } from "cn";

// Home's cards in the draft's grid (owner 2026-12-07, DESIGN.md §5): stat tiles, spending by category
// against the budgets, and what needs attention. Plain markup with no data reads, so the design system
// page shows the same parts with sample numbers. A part is a link only when it is given a page: the
// specimens get none, and budgets and bills have no page yet.

type DashboardText = Messages["dashboard"];

/** A few points as a small line, oldest first. Decoration: the tile's number and line say it in words. */
export function Sparkline({ points, className }: { points: number[]; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const step = 100 / (points.length - 1);
  const path = points.map((v, i) => `${(i * step).toFixed(2)},${(28 - ((v - min) / span) * 24).toFixed(2)}`).join(" ");
  return (
    <svg aria-hidden viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("h-8 w-12 shrink-0 overflow-visible sm:w-20", className)}>
      <polyline points={path} fill="none" stroke="var(--chart-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** One figure with its label and one line of context; red only when the line is a problem (DESIGN.md §3 "Status"). */
export function StatTile({
  label,
  value,
  detail,
  problem = false,
  points,
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  problem?: boolean;
  points?: number[];
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-muted-foreground">{label}</span>
        {points && <Sparkline points={points} className="-mt-1" />}
      </span>
      <span className="font-heading text-2xl leading-tight font-semibold tabular-nums">{value}</span>
      <span className={cn("text-xs", problem ? "text-destructive" : "text-muted-foreground")}>{detail}</span>
    </>
  );
  const frame = cn("flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-4", problem && "border-destructive/40", className);
  if (!href) return <div className={frame}>{body}</div>;
  return (
    <Link href={href} className={cn(frame, "outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring")}>
      {body}
    </Link>
  );
}

export interface SpendRow {
  key: string;
  name: string;
  spent: number;
  budget: number | null;
}

/**
 * This month's spending per category as bars on one scale, the largest amount (spent or budget) full
 * width. A category with a budget has a mark where the budget ends, and its bar turns red past it.
 */
export function SpendingList({
  rows,
  other,
  format,
  text,
}: {
  rows: SpendRow[];
  other: number;
  format: NumberFormat;
  text: DashboardText["spending"];
}) {
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  const max = Math.max(1, other, ...rows.map((r) => Math.max(r.spent, r.budget ?? 0)));
  const all = other > 0 ? [...rows, { key: "other", name: text.other, spent: other, budget: null }] : rows;
  return (
    <ul className="flex flex-col gap-4">
      {all.map((row) => {
        const over = row.budget !== null && row.spent > row.budget;
        return (
          <li key={row.key} className="flex flex-col gap-1.5">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
              <span className={cn("min-w-0 truncate font-medium", row.key === "other" && "text-muted-foreground")}>{row.name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                <span className={cn("text-sm text-foreground", over && "text-destructive")}>{idr(row.spent)}</span>
                {row.budget !== null && ` ${text.of.replace("{budget}", idr(row.budget))}`}
              </span>
            </span>
            <div
              className="relative h-2 rounded-full bg-muted"
              {...(row.budget !== null
                ? {
                    role: "meter",
                    "aria-label": row.name,
                    "aria-valuemin": 0,
                    "aria-valuemax": row.budget,
                    "aria-valuenow": row.spent,
                    "aria-valuetext": text.meter.replace("{spent}", idr(row.spent)).replace("{budget}", idr(row.budget)),
                  }
                : { "aria-hidden": true })}
            >
              <div
                className={cn("h-full rounded-full", over ? "bg-destructive" : row.key === "other" ? "bg-muted-foreground/40" : "bg-primary")}
                style={{ width: `${(row.spent / max) * 100}%` }}
              />
              {row.budget !== null && (
                <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/70" style={{ left: `calc(${(row.budget / max) * 100}% - 1px)` }} />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export type AttentionItem =
  | { kind: "bill"; key: string; name: string; amount: number; currency: Currency; days: number; overdue: boolean; missed: number }
  | { kind: "card"; key: string; name: string; amount: number; days: number }
  | { kind: "budget"; key: string; name: string; spent: number; budget: number };

/**
 * What needs a look, as notices (components/reui/alert): destructive for an overdue bill or a budget gone
 * over, the plain notice for a payment coming due. One quiet notice says when nothing does. The list is
 * read with the page, so the notices are not live regions. Past `limit` the rest is one line, "3 more":
 * the list has no page of its own yet to open.
 */
export function AttentionList({
  items,
  format,
  locale,
  text,
  limit = 5,
}: {
  items: AttentionItem[];
  limit?: number;
  format: NumberFormat;
  /** Intl locale (`en-GB`), for "tomorrow" and "in 3 days". */
  locale: string;
  text: DashboardText["attention"];
}) {
  if (items.length === 0) {
    return (
      <Alert role="status">
        <CircleCheckIcon aria-hidden />
        <AlertTitle>{text.clear}</AlertTitle>
        <AlertDescription>{text.clearText}</AlertDescription>
      </Alert>
    );
  }
  const when = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const idr = (amount: number) => formatMoney(amount, "IDR", format);
  return (
    <ul className="flex flex-col gap-2">
      {items.slice(0, limit).map((item) => {
        let icon = <CalendarClockIcon aria-hidden />;
        let problem = false;
        let detail: React.ReactNode;
        if (item.kind === "bill") {
          problem = item.overdue;
          detail = (
            <span>
              {(item.overdue ? text.overdue : text.due).replace("{when}", when.format(item.days, "day"))} ·{" "}
              <Money amount={item.amount} currency={item.currency} format={format} className="text-foreground" />
              {item.missed > 1 && ` · ${text.missed.replace("{count}", String(item.missed))}`}
            </span>
          );
        } else if (item.kind === "card") {
          icon = <CreditCardIcon aria-hidden />;
          detail = `${text.card.replace("{when}", when.format(item.days, "day"))} · ${text.owes.replace("{amount}", idr(item.amount))}`;
        } else {
          icon = <TriangleAlertIcon aria-hidden />;
          problem = true;
          detail = text.over.replace("{spent}", idr(item.spent)).replace("{budget}", idr(item.budget));
        }
        return (
          <li key={item.key}>
            <Alert variant={problem ? "destructive" : "default"} role={undefined}>
              {icon}
              <AlertTitle className="truncate">{item.name}</AlertTitle>
              <AlertDescription className="tabular-nums">{detail}</AlertDescription>
            </Alert>
          </li>
        );
      })}
      {items.length > limit && (
        <li className="px-1 text-sm text-muted-foreground">{text.more.replace("{count}", String(items.length - limit))}</li>
      )}
    </ul>
  );
}
