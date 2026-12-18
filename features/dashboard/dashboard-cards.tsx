import Link from "next/link";
import { Fragment } from "react";
import { CalendarClockIcon, CalendarHeartIcon, CircleCheckIcon, ClipboardListIcon, CreditCardIcon, TriangleAlertIcon, WrenchIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Money } from "@/components/money";
import { budgetBar, overColor } from "@/features/budgets/client";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { smoothPath } from "@/lib/smooth-path";
import { cn } from "cn";
import { dueGroup } from "./dashboard.rules";

// Home's cards in the draft's grid (owner 2026-12-07, DESIGN.md §5): stat tiles, spending by category
// against the budgets, and what needs attention. Plain markup with no data reads, so the design system
// page shows the same parts with sample numbers. A part is a link only when it is given a page: the
// specimens get none, and budgets and bills have no page yet.

type DashboardText = Messages["dashboard"];

/**
 * A trend as a small line with a flat fill, oldest first, the full width of its tile. The range runs
 * from the lowest to the highest point, so a small change still shows its shape. Decoration: the
 * tile's number and line say it in words.
 */
export function Sparkline({ points, className }: { points: number[]; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const step = 100 / (points.length - 1);
  const line = smoothPath(points.map((v, i) => [i * step, 30 - ((v - min) / span) * 26]));
  return (
    <svg aria-hidden viewBox="0 0 100 32" preserveAspectRatio="none" className={cn("h-10 w-full overflow-visible", className)}>
      <path d={`${line}L100,32L0,32Z`} fill="var(--chart-1)" fillOpacity={0.12} />
      <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * What the month's budgets allow, as one bar: the part spent, and a mark for how far the month is.
 * Spending ahead of the mark is ahead of pace; past the budget the whole bar is red, deeper the further
 * over (budgetBar, owner 2026-12-18), with a mark where the budget ended.
 */
export function BudgetMeter({
  spent,
  budget,
  day,
  days,
  label,
  valueText,
}: {
  spent: number;
  budget: number;
  day: number;
  days: number;
  label: string;
  valueText: string;
}) {
  const bar = budgetBar(spent, budget);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={budget}
      aria-valuenow={Math.min(spent, budget)}
      aria-valuetext={valueText}
      className="relative my-4 h-2 rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full", !bar.over && "bg-primary")}
        style={{ width: `${bar.width * 100}%`, background: bar.over ? overColor(bar.depth) : undefined }}
      />
      {bar.mark !== null && (
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-background/80" style={{ left: `calc(${bar.mark * 100}% - 1px)` }} />
      )}
      <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/70" style={{ left: `calc(${(day / days) * 100}% - 1px)` }} />
    </div>
  );
}

/**
 * One figure with its label, an optional small chart under it, and one line of context at the foot, so
 * the lines of tiles in a row line up. Red only when the line is a problem (DESIGN.md §3 "Status").
 */
export function StatTile({
  label,
  value,
  detail,
  problem = false,
  chart,
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  problem?: boolean;
  /** A sparkline or a meter, the tile's width. */
  chart?: React.ReactNode;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <span className="min-w-0 truncate text-sm text-muted-foreground">{label}</span>
      <span className="font-heading text-2xl leading-tight font-semibold tabular-nums">{value}</span>
      {chart}
      <span className={cn("mt-auto text-xs", problem ? "text-destructive" : "text-muted-foreground")}>{detail}</span>
    </>
  );
  const frame = cn("flex min-w-0 flex-col gap-1 rounded-xl border bg-card shadow-card p-4", problem && "border-destructive/40", className);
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
  /** The category's icon key (features/categories/category.icons.ts); null when the category is gone. */
  icon?: string | null;
  spent: number;
  budget: number | null;
  /** A group's children with what each spent, largest first; empty for a category without children. */
  parts?: { key: string; name: string; spent: number }[];
}

export { SpendingAll, SpendingMap } from "./spending-map";

/** The item's reminder row, when the job has written one: what "Done" and "read" act on. */
type ItemReminder = { id: string; unread: boolean };

export type AttentionItem =
  | {
      kind: "bill";
      key: string;
      billAppId: string;
      name: string;
      amount: number;
      currency: Currency;
      days: number;
      overdue: boolean;
      missed: number;
      /** What Pay fills the entry form with (Home, owner 2026-12-09); none in the design system's samples. */
      pay?: { accountAppId: string; categoryAppId: string; debtAppId: string | null; due: string };
      reminder?: ItemReminder;
    }
  | { kind: "card"; key: string; cardAppId?: string; name: string; amount: number; days: number; reminder?: ItemReminder }
  | { kind: "service"; key: string; name: string; days: number; dated: boolean; overdue: boolean; reminder?: ItemReminder }
  | { kind: "date"; key: string; name: string; days: number; reminder?: ItemReminder }
  | { kind: "todo"; key: string; name: string; days: number; overdue: boolean; reminder?: undefined }
  | { kind: "budget"; key: string; name: string; spent: number; budget: number };

/** A message with `{name}` placeholders, each replaced by its node: an amount drawn in its place. */
function fill(template: string, values: Record<string, React.ReactNode>): React.ReactNode[] {
  return template.split(/\{(\w+)\}/).map((part, i) => (i % 2 === 1 ? <Fragment key={i}>{values[part] ?? `{${part}}`}</Fragment> : part));
}

/**
 * What an attention item says: its icon, whether it is a problem (overdue, or a budget gone over), and its
 * line under the name. Shared by Home's Needs attention and the notifications page.
 */
export function attentionParts(
  item: AttentionItem,
  text: DashboardText["attention"],
  when: Intl.RelativeTimeFormat,
  amount: (value: number, currency?: Currency) => React.ReactNode,
): { icon: React.ReactNode; problem: boolean; detail: React.ReactNode } {
  let icon = <CalendarClockIcon aria-hidden />;
  let problem = false;
  let detail: React.ReactNode;
  if (item.kind === "bill") {
    problem = item.overdue;
    detail = (
      <span>
        {(item.overdue ? text.overdue : text.due).replace("{when}", when.format(item.days, "day"))} · {amount(item.amount, item.currency)}
        {item.missed > 1 && ` · ${text.missed.replace("{count}", String(item.missed))}`}
      </span>
    );
  } else if (item.kind === "card") {
    icon = <CreditCardIcon aria-hidden />;
    detail = (
      <span>
        {text.card.replace("{when}", when.format(item.days, "day"))} · {fill(text.owes, { amount: amount(item.amount) })}
      </span>
    );
  } else if (item.kind === "date") {
    icon = <CalendarHeartIcon aria-hidden />;
    detail = <span>{text.date.replace("{when}", when.format(item.days, "day"))}</span>;
  } else if (item.kind === "todo") {
    icon = <ClipboardListIcon aria-hidden />;
    problem = item.overdue;
    detail = <span>{(item.overdue ? text.todoOverdue : text.todoDue).replace("{when}", when.format(item.days, "day"))}</span>;
  } else if (item.kind === "service") {
    icon = <WrenchIcon aria-hidden />;
    problem = item.overdue;
    detail = <span>{item.dated ? (item.overdue ? text.serviceOverdue : text.serviceDue).replace("{when}", when.format(item.days, "day")) : text.serviceKm}</span>;
  } else {
    icon = <TriangleAlertIcon aria-hidden />;
    problem = true;
    detail = <span>{fill(text.over, { spent: amount(item.spent), budget: amount(item.budget) })}</span>;
  }
  return { icon, problem, detail };
}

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
  payButton,
  doneButton,
  title,
  grouped = false,
}: {
  items: AttentionItem[];
  /** A bill's Pay: on Home it opens the payment right there, dated today (owner 2026-12-08, 2026-12-09). */
  payButton?: (item: Extract<AttentionItem, { kind: "bill" }>) => React.ReactNode;
  /** A reminder's Done, for the whole household (R2.7). */
  doneButton?: (item: AttentionItem & { reminder?: ItemReminder }) => React.ReactNode;
  /** An item's name, as a link to what it is about; the name alone without it. */
  title?: (item: AttentionItem) => React.ReactNode;
  /** Headings for Overdue, Today and This week (the notifications page). */
  grouped?: boolean;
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
  // the amounts stand out of the line in the text color, the words around them stay quiet (owner 2026-12-10)
  const amount = (value: number, currency: Currency = "IDR") => (
    <Money amount={value} currency={currency} format={format} className="font-medium text-foreground" />
  );
  return (
    <ul className="flex flex-col gap-2">
      {items.slice(0, limit).map((item, index, shown) => {
        const group = grouped ? dueGroup(item) : null;
        const heading = group && (index === 0 || dueGroup(shown[index - 1]!) !== group) ? text.groups[group] : null;
        const reminder = item.kind === "budget" ? undefined : item.reminder;
        const { icon, problem, detail } = attentionParts(item, text, when, amount);
        return (
          <li key={item.key} className="flex flex-col gap-2">
            {heading && <h2 className="px-1 pt-1 text-sm font-medium text-muted-foreground">{heading}</h2>}
            <Alert variant={problem ? "destructive" : "default"} role={undefined} className={title ? "has-[a:hover]:bg-accent" : undefined}>
              {icon}
              {/* the name first and strong, the detail a step down (owner 2026-12-10: "no text hierarchy") */}
              <AlertTitle className="flex items-center gap-1.5 font-semibold">
                {/* this member has not opened it yet */}
                {reminder?.unread && (
                  <>
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
                    <span className="sr-only">{text.unread}</span>
                  </>
                )}
                <span className="truncate">{title ? title(item) : item.name}</span>
              </AlertTitle>
              <AlertDescription className="block text-xs tabular-nums">{detail}</AlertDescription>
              {((item.kind === "bill" && payButton) || (reminder && doneButton)) && (
                <AlertAction className="relative z-10 flex items-center gap-1">
                  {reminder && doneButton?.(item)}
                  {item.kind === "bill" && payButton?.(item)}
                </AlertAction>
              )}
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
