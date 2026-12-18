"use client";

import { useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PencilIcon, ZapIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MonthCalendar, type CalendarEvent } from "@/components/month-calendar";
import type { Lookups } from "@/features/transactions/client";
import { dueDaysIn } from "./recurring.board";
import type { BillItem, RecurringText } from "./recurring-board";
import { useDayText } from "@/components/day-text";

// The Recurring page's Cards and Calendar modes (DESIGN.md §9 "View modes"). Cards: a column per
// section, kanban-style, scrolling sideways when they do not fit. Calendar: each bill on its due days,
// red when overdue, quiet when paid; a chip opens the bill.

type Money = (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) => string;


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
  const day = useDayText();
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
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={cn("text-sm font-medium", section === "ended" && "text-muted-foreground")}>{bill.name}</span>
                      {bill.autoPay && <AutoPayBadge label={t.autoPay} />}
                    </span>
                    <span className="font-heading text-base font-semibold tabular-nums">{money(bill, bill.amount)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {bill.day ? (section === "paid" ? t.paidOn : section === "scheduled" ? t.scheduledOn : t.due).replace("{date}", day(bill.day)) : null}
                      {bill.day && " · "}
                      {accountName(bill.accountAppId)}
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

/** Auto pay at a glance (owner 2026-12-09: "not easy to scan by eye"): a small badge with a bolt beside the name. */
export function AutoPayBadge({ label }: { label: string }) {
  return (
    <Badge variant="secondary" className="gap-1">
      <ZapIcon aria-hidden className="size-3" />
      {label}
    </Badge>
  );
}

/**
 * Recurring on a computer (owner 2026-12-09: "show it as a table with quick actions"): one table per section,
 * the bill with its badges, when, how it repeats, the account, the amount, then Pay and Edit. A row opens
 * the bill's detail.
 */
export function BillTable({
  section,
  rows,
  text,
  money,
  accountName,
  schedule,
  onOpen,
  onPay,
  onEdit,
}: {
  section: BillItem["section"];
  rows: BillItem[];
  text: RecurringText;
  money: Money;
  accountName: (id: string) => string;
  schedule: (bill: BillItem) => string;
  onOpen: (bill: BillItem) => void;
  onPay: (bill: BillItem) => (() => void) | null;
  onEdit: (bill: BillItem) => void;
}) {
  const day = useDayText();
  const { t } = text;
  const muted = section === "paid" || section === "scheduled" || section === "ended";
  return (
    <section aria-labelledby={`bills-${section}`} className="flex flex-col gap-2">
      <h2 id={`bills-${section}`} className={cn("text-sm font-medium", section === "overdue" && "text-destructive")}>
        {t.sections[section]}
      </h2>
      <div className="rounded-xl border">
        {/* fixed widths: the sections' tables line up under each other */}
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead>{t.name}</TableHead>
              <TableHead className="w-32">{t.when}</TableHead>
              <TableHead className="hidden w-44 lg:table-cell">{t.type}</TableHead>
              <TableHead className="w-32">{t.account}</TableHead>
              <TableHead className="w-32 text-right">{t.amount}</TableHead>
              <TableHead className="w-28">
                <span className="sr-only">{t.actions}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((bill) => {
              const pay = onPay(bill);
              return (
                <TableRow key={bill.appId} className="cursor-pointer" onClick={() => onOpen(bill)}>
                  <TableCell className="max-w-80 whitespace-normal">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={cn("font-medium", section === "ended" && "text-muted-foreground")}>{bill.name}</span>
                      {bill.autoPay && <AutoPayBadge label={t.autoPay} />}
                      {bill.missed > 1 && <Badge variant="destructive">{t.missed.replace("{count}", String(bill.missed))}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className={cn("tabular-nums", section === "overdue" ? "text-destructive" : "text-muted-foreground")}>
                    {bill.day ? (section === "paid" ? t.paidOn : section === "scheduled" ? t.scheduledOn : t.due).replace("{date}", day(bill.day)) : "—"}
                    {section === "paid" && bill.nextDue && <span className="block text-xs">{t.next.replace("{date}", day(bill.nextDue))}</span>}
                  </TableCell>
                  <TableCell className="hidden whitespace-normal text-muted-foreground lg:table-cell">{schedule(bill)}</TableCell>
                  <TableCell className="truncate text-muted-foreground">{accountName(bill.accountAppId)}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", muted && "text-muted-foreground")}>{money(bill, bill.amount)}</TableCell>
                  <TableCell>
                    {/* the actions do not open the row */}
                    <span onClick={(event) => event.stopPropagation()} className="flex items-center justify-end gap-1">
                      {pay && (
                        <Button size="sm" variant={section === "overdue" ? "default" : "outline"} onClick={pay} aria-label={`${t.pay} ${bill.name}`}>
                          {t.pay}
                        </Button>
                      )}
                      <Button size="icon-sm" variant="ghost" onClick={() => onEdit(bill)} aria-label={`${t.edit}: ${bill.name}`}>
                        <PencilIcon />
                      </Button>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
