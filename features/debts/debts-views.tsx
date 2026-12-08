"use client";

import { cn } from "cn";
import { ChartTable } from "@/components/chart-parts";
import { formatDate } from "@/lib/dates";
import type { DebtItem, DebtsText } from "./debts-board";

// The Debts page's Cards and Graph modes (DESIGN.md §9 "View modes"). Cards: Borrowed, Lent and Settled
// as columns. Graph: the open debts as a sorted bar list, each bar what was paid back (chart-1) and what
// is still open (chart-2), with the numbers as a table under it (DESIGN.md §3: two series at most).

type Money = (debt: DebtItem, amount: number) => string;

const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));

export function DebtCards({
  groups,
  text,
  money,
  onOpen,
}: {
  groups: { key: string; label: string; rows: DebtItem[] }[];
  text: DebtsText;
  money: Money;
  onOpen: (debt: DebtItem) => void;
}) {
  const { t } = text;
  return (
    <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      {groups.map(({ key, label, rows }) => (
        <section key={key} aria-labelledby={`debt-cards-${key}`} className="flex w-72 shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/40 p-2">
          <h2 id={`debt-cards-${key}`} className="flex items-center justify-between px-1 text-sm font-medium">
            {label}
            <span className="text-xs text-muted-foreground tabular-nums">{rows.length}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {rows.map((debt) => (
              <li key={debt.appId}>
                <button
                  type="button"
                  onClick={() => onOpen(debt)}
                  className="flex w-full flex-col gap-1 rounded-lg border bg-card p-3 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn("text-sm font-medium", debt.settled && "text-muted-foreground")}>{debt.name}</span>
                  <span className="font-heading text-base font-semibold tabular-nums">{money(debt, debt.settled ? debt.principal : debt.remaining)}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {debt.settled ? t.settled : t.remainingOf.replace("{remaining}", money(debt, debt.remaining)).replace("{principal}", money(debt, debt.principal))}
                  </span>
                  {!debt.settled && (
                    <span aria-hidden className="mt-1 h-1.5 rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(1, debt.repaid / debt.principal) * 100}%` }} />
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">{t.since.replace("{date}", day(debt.date))}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function DebtGraph({ debts, text, money, onOpen }: { debts: DebtItem[]; text: DebtsText; money: Money; onOpen: (debt: DebtItem) => void }) {
  const { t } = text;
  const sorted = [...debts].sort((a, b) => b.principal - a.principal);
  const largest = sorted[0]?.principal ?? 1;
  if (sorted.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <section className="flex flex-col gap-4 rounded-xl border p-4">
      <ul className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" />
          {t.graph.repaid}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-2" />
          {t.graph.open}
        </li>
      </ul>
      <ul className="flex flex-col gap-3">
        {sorted.map((debt) => (
          <li key={debt.appId}>
            <button
              type="button"
              onClick={() => onOpen(debt)}
              className="flex w-full flex-col gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-baseline justify-between gap-4 text-sm">
                <span className="truncate font-medium">
                  {debt.name} <span className="text-xs font-normal text-muted-foreground">{t.types[debt.type]}</span>
                </span>
                <span className="tabular-nums">{money(debt, debt.remaining)}</span>
              </span>
              {/* the bar's length is the debt's size against the largest, so debts compare */}
              <span aria-hidden className="flex h-3 overflow-hidden rounded-sm bg-muted" style={{ width: `${Math.max(4, (debt.principal / largest) * 100)}%` }}>
                <span className="h-full bg-chart-1" style={{ width: `${(Math.min(debt.repaid, debt.principal) / debt.principal) * 100}%` }} />
                <span className="h-full bg-chart-2" style={{ width: `${(debt.remaining / debt.principal) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ChartTable
        label={t.graph.showTable}
        title={t.title}
        columns={[t.name, t.graph.repaid, t.graph.open]}
        rows={sorted.map((d) => [d.name, Math.min(d.repaid, d.principal), d.remaining])}
        format={(value) => money(sorted[0]!, value)}
      />
    </section>
  );
}
