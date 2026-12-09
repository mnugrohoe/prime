"use client";

import { useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MonthCalendar, type CalendarEvent } from "@/components/month-calendar";
import { formatDate } from "@/lib/dates";
import type { Lookups } from "@/features/transactions/client";
import { dueDaysIn } from "./recurring.board";
import type { BillItem, RecurringText } from "./recurring-board";

// The Recurring page's Cards and Calendar modes (DESIGN.md §9 "View modes"). Cards: a column per
// section, kanban-style, scrolling sideways when they do not fit. Calendar: each bill on its due days,
// red when overdue, quiet when paid; a chip opens the bill.

type Money = (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) => string;

const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));

export function BillCards({
  groups,
  text,
  money,
  accountName,
  onOpen,
  onPay,
}: {
  groups: { section: BillItem["section"]; rows: BillItem[] }[];
  text: RecurringText;
  money: Money;
  accountName: (id: string) => string;
  onOpen: (bill: BillItem) => void;
  /** The Pay action for a bill that can be paid now, else null. */
  onPay: (bill: BillItem) => (() => void) | null;
}) {
  const { t } = text;
  return (
    <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      {groups.map(({ section, rows }) => (
        <section key={section} aria-labelledby={`cards-${section}`} className="flex w-72 shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/40 p-2">
          <h2 id={`cards-${section}`} className={cn("flex items-center justify-between px-1 text-sm font-medium", section === "overdue" && "text-destructive")}>
            {t.sections[section]}
            <span className="text-xs text-muted-foreground tabular-nums">{rows.length}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {rows.map((bill) => {
              const pay = onPay(bill);
              return (
                <li key={bill.appId} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
                  <button type="button" onClick={() => onOpen(bill)} className="flex flex-col gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
                    <span className={cn("text-sm font-medium", section === "ended" && "text-muted-foreground")}>{bill.name}</span>
                    <span className="font-heading text-base font-semibold tabular-nums">{money(bill, bill.amount)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {bill.day ? (section === "paid" ? t.paidOn : t.due).replace("{date}", day(bill.day)) : null}
                      {bill.day && " · "}
                      {accountName(bill.accountAppId)}
                      {bill.autoPay && ` · ${t.autoPay}`}
                    </span>
                  </button>
                  {(bill.missed > 1 || pay) && (
                    <div className="flex items-center justify-between gap-2">
                      {bill.missed > 1 ? <Badge variant="destructive">{t.missed.replace("{count}", String(bill.missed))}</Badge> : <span />}
                      {pay && (
                        <Button size="sm" variant={section === "overdue" ? "default" : "outline"} onClick={pay} aria-label={`${t.pay} ${bill.name}`}>
                          {t.pay}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function BillCalendar({
  bills,
  lookups,
  text,
  money,
  onOpen,
}: {
  bills: BillItem[];
  lookups: Lookups;
  text: RecurringText;
  money: Money;
  onOpen: (bill: BillItem) => void;
}) {
  const [month, setMonth] = useState(lookups.today.slice(0, 7));
  const events: CalendarEvent[] = bills
    .filter((bill) => bill.active)
    .flatMap((bill) => {
      const status = new Map(bill.history.map((p) => [p.due, p.status]));
      return dueDaysIn(bill, month).map((due) => {
        // a period not in the history yet is still to come
        const state = status.get(due) ?? "UNPAID";
        return {
          key: `${bill.appId}-${due}`,
          day: due,
          label: bill.name,
          detail: money(bill, bill.amount),
          tone: state === "OVERDUE" ? "danger" : state === "PAID" ? "done" : state === "SKIPPED" ? "muted" : "default",
          onSelect: () => onOpen(bill),
        } satisfies CalendarEvent;
      });
    });
  return <MonthCalendar month={month} onMonth={setMonth} today={lookups.today} events={events} locale={lookups.locale} text={text.views} />;
}
