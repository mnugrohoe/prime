"use client";

import { CircleCheckIcon } from "lucide-react";
import { Money } from "@/components/money";
import { attentionParts, type AttentionItem } from "@/features/dashboard/dashboard-cards";
import { budgetBar, overColor } from "@/features/budgets/client";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { cn } from "cn";
import { notificationGroups, overShare } from "./notification.rules";

// The notifications page's list (owner 2026-12-18, "notifikasi ini perlu kita rombak"): sections Overdue,
// Today, This week and Budgets, each one card of plain rows. Red is kept for what is late or over: the
// round icon and the line that says so; the red notice box is left to the server's problem alone, so a
// budget gone over no longer looks like the spreadsheet failing. A budget's row says how much it is over
// and carries its percent in the same deepening red as its bar (budgetBar), furthest over first.

type AttentionText = Messages["dashboard"]["attention"];

function fill(template: string, values: Record<string, React.ReactNode>): React.ReactNode[] {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    return key && key in values ? <span key={i}>{values[key]}</span> : part;
  });
}

export function NotificationList({
  items,
  format,
  locale,
  text,
  t,
  limit,
  payButton,
  doneButton,
  title,
}: {
  items: AttentionItem[];
  format: NumberFormat;
  /** Intl locale (`en-GB`), for "tomorrow", "in 3 days" and the percent. */
  locale: string;
  text: AttentionText;
  t: Messages["notifications"];
  limit: number;
  payButton?: (item: Extract<AttentionItem, { kind: "bill" }>) => React.ReactNode;
  doneButton?: (item: AttentionItem) => React.ReactNode;
  title?: (item: AttentionItem) => React.ReactNode;
}) {
  if (items.length === 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-2 rounded-xl border bg-card shadow-card px-4 py-8 text-center">
        <CircleCheckIcon aria-hidden className="size-6 text-muted-foreground" />
        <p className="font-medium">{text.clear}</p>
        <p className="text-sm text-muted-foreground">{text.clearText}</p>
      </div>
    );
  }
  const when = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
  const amount = (value: number, currency: Currency = "IDR") => <Money amount={value} currency={currency} format={format} className="font-medium" />;
  const sections = notificationGroups(items.slice(0, limit));

  return (
    <div className="flex flex-col gap-5">
      {sections.map(({ group, items: rows }) => (
        <section key={group} aria-labelledby={`notifications-${group}`} className="flex flex-col gap-2">
          <h2 id={`notifications-${group}`} className="flex items-center gap-2 px-1 text-sm font-medium text-muted-foreground">
            {text.groups[group]}
            <span className="rounded-full bg-muted px-1.5 text-xs leading-5 tabular-nums">{rows.length}</span>
          </h2>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
            {rows.map((item) => {
              const { icon, problem, detail } = attentionParts(item, text, when, amount);
              const reminder = item.kind === "budget" ? undefined : item.reminder;
              const share = item.kind === "budget" ? overShare(item.spent, item.budget) : 0;
              return (
                <li key={item.key} className="relative flex min-h-14 items-center gap-3 px-3 py-2.5 has-[a:hover]:bg-accent">
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full [&>svg]:size-4",
                      problem ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {icon}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      {reminder?.unread && (
                        <>
                          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
                          <span className="sr-only">{text.unread}</span>
                        </>
                      )}
                      <span className="truncate">{title ? title(item) : item.name}</span>
                    </span>
                    {item.kind === "budget" ? (
                      <span className="text-xs tabular-nums">
                        <span className="text-destructive">{fill(t.overBy, { amount: amount(item.spent - item.budget) })}</span>
                        <span className="text-muted-foreground"> · {fill(t.ofBudget, { spent: amount(item.spent), budget: amount(item.budget) })}</span>
                      </span>
                    ) : (
                      <span className={cn("text-xs tabular-nums", problem ? "text-destructive" : "text-muted-foreground")}>{detail}</span>
                    )}
                  </div>
                  {item.kind === "budget" && Number.isFinite(share) && (
                    // how far over, in the bar's own red: deeper the further over (owner 2026-12-18)
                    <span
                      className="shrink-0 rounded-full px-2 text-xs leading-6 font-medium text-background tabular-nums"
                      style={{ background: overColor(budgetBar(item.spent, item.budget).depth) }}
                    >
                      {percent.format(share)}
                    </span>
                  )}
                  {((item.kind === "bill" && payButton) || (reminder && doneButton)) && (
                    <span className="relative z-10 flex shrink-0 items-center gap-1">
                      {reminder && doneButton?.(item)}
                      {item.kind === "bill" && payButton?.(item)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {items.length > limit && <p className="px-1 text-sm text-muted-foreground">{text.more.replace("{count}", String(items.length - limit))}</p>}
    </div>
  );
}
