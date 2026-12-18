"use client";

import { InfoTip, TitleWithTip } from "@/components/info-tip";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MonthCalendar, type CalendarEvent } from "@/components/month-calendar";
import { compactNumber } from "@/components/chart-parts";
import { Skeleton } from "@/components/ui/skeleton";
import { FlowChart } from "@/features/accounts/client";
import { fetchTransactionSummary } from "./transaction.actions";
import { toQueryFilter, type ListFilter, type Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";

// The Transactions page's Graph and Calendar modes (DESIGN.md §9 "View modes"): the rows the filters
// match, as money in and out by month (the accounts' bar chart) or by day on a month. Read from the
// server for all the matching rows, not only the loaded page; a save refreshes it with the list
// (its key starts with "transactions"). A day on the calendar opens the list for that day.

export function TransactionInsight({
  view,
  filter,
  lookups,
  text,
  onPickDay,
}: {
  view: "graph" | "calendar";
  filter: ListFilter;
  lookups: Lookups;
  text: TransactionsText;
  onPickDay: (day: string) => void;
}) {
  const { t, charts } = text;
  const query = toQueryFilter(filter);
  const summary = useQuery({
    queryKey: ["transactions", "summary", query],
    queryFn: async () => {
      const result = await fetchTransactionSummary(query);
      if (!result.ok) throw new Error(result.error.code);
      return result.data;
    },
    placeholderData: keepPreviousData,
  });
  const [month, setMonth] = useState((filter.period?.to ?? lookups.today).slice(0, 7));

  if (summary.isError) return <p className="py-10 text-center text-sm text-destructive">{text.errors.STORAGE}</p>;
  if (!summary.data) return <Skeleton className="h-80 w-full rounded-xl" />;

  if (view === "graph") {
    return (
      <section aria-labelledby="tx-graph" className="flex flex-col gap-3 rounded-xl border p-4">
        <TitleWithTip as="h2" id="tx-graph" title={t.insight.title} tip={t.insight.hint} aboutLabel={text.common.aboutTip.replace("{title}", t.insight.title)} className="font-heading text-base font-semibold" />
        <FlowChart
          points={summary.data.months}
          currency="IDR"
          format={lookups.format}
          locale={lookups.locale}
          text={charts}
          labels={{ in: t.insight.income, out: t.insight.expense }}
        />
      </section>
    );
  }

  const events: CalendarEvent[] = Object.entries(summary.data.days)
    .filter(([day]) => day.startsWith(month))
    .flatMap(([day, sums]) => {
      const open = () => onPickDay(day);
      const out: CalendarEvent[] = [];
      if (sums.in > 0)
        out.push({ key: `${day}-in`, day, label: `+${compactNumber(sums.in, lookups.locale, lookups.format)}`, detail: t.insight.income, tone: "default", onSelect: open });
      if (sums.out > 0)
        out.push({ key: `${day}-out`, day, label: `−${compactNumber(sums.out, lookups.locale, lookups.format)}`, detail: t.insight.expense, tone: "done", onSelect: open });
      return out;
    });
  return (
    <div className="flex flex-col gap-2">
      {/* how the sums are made, on request (Clean screens): above the grid, beside nothing else */}
      <div className="flex justify-end">
        <InfoTip label={text.common.aboutTip.replace("{title}", t.insight.title)}>{t.insight.hint}</InfoTip>
      </div>
      <MonthCalendar month={month} onMonth={setMonth} today={lookups.today} events={events} locale={lookups.locale} text={text.views} />
    </div>
  );
}
