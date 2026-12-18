"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, FileDownIcon, FilesIcon, FileTextIcon } from "lucide-react";
import { cn } from "cn";
import { ChoiceSelect } from "@/components/choice-select";
import { useDevice } from "@/components/device";
import { TitleWithTip } from "@/components/info-tip";
import { SenText } from "@/components/money";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FlowChart } from "@/features/accounts/client";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import type { Report } from "./reports.data";
import { reportTabs, type ReportTab } from "./reports.rules";

// Reports (R4.4, R4.5; docs/02-DESIGN.md §3.17): one month with the eleven before it, for everyone or one
// member. Tabs for cash flow, categories (against budget and the month before), accounts, events (analytics
// accounts) and wealth. The month and the person are in the address; so is the tab, for the PDF.

export type ReportsText = {
  t: Messages["reports"];
  people: Messages["people"];
  charts: Messages["accounts"]["charts"];
  common: Messages["common"];
};

export function ReportsView({
  report,
  tab: initialTab,
  today,
  format,
  locale,
  path,
  text,
}: {
  report: Report;
  tab: ReportTab;
  today: string;
  format: NumberFormat;
  locale: string;
  /** The page's address with the locale. */
  path: string;
  text: ReportsText;
}) {
  const { t } = text;
  const router = useRouter();
  const phone = useDevice() === "phone";
  const [tab, setTab] = useState(initialTab);
  const monthName = (key: string, style: "long" | "short" = "long") =>
    new Intl.DateTimeFormat(locale, { month: style, year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
  const href = (changes: { month?: string; person?: Person | null; tab?: ReportTab }) => {
    const params = new URLSearchParams();
    const month = changes.month ?? report.month;
    const person = changes.person === undefined ? report.person : changes.person;
    const next = changes.tab ?? tab;
    if (month !== today.slice(0, 7)) params.set("month", month);
    if (person) params.set("person", person);
    if (next !== "cashflow") params.set("tab", next);
    const query = params.toString();
    return query ? `${path}?${query}` : path;
  };
  const shift = (by: number) => {
    const [year, m] = report.month.split("-").map(Number) as [number, number];
    const n = year * 12 + (m - 1) + by;
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
  };
  // the PDF of one tab, or of every tab (`all`, owner 2026-12-18), for this month and person
  const pdfHref = (which: ReportTab | "all") => `/api/reports/pdf?${new URLSearchParams({ month: report.month, tab: which, ...(report.person ? { person: report.person } : {}) })}`;
  const pick = (next: ReportTab) => {
    setTab(next);
    // the address follows the tab without a new render, so a reload or the PDF keeps it
    window.history.replaceState(null, "", href({ tab: next }));
  };
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            <FileDownIcon /> {t.exportPdf} <ChevronDownIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem render={<a href={pdfHref(tab)} />}>
              <FileTextIcon /> {t.pdfThisTab.replace("{tab}", t.tabs[tab])}
            </DropdownMenuItem>
            <DropdownMenuItem render={<a href={pdfHref("all")} />}>
              <FilesIcon /> {t.pdfAllTabs}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className={cn("flex flex-wrap items-center gap-2", phone && "flex-col items-stretch")}>
        <div className="flex items-center gap-2">
          <Link href={href({ month: shift(-1) })} aria-label={text.common.views.prevMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeftIcon />
          </Link>
          <h2 className={cn("min-w-40 text-center font-heading text-base font-semibold", phone && "flex-1")} aria-live="polite">
            {monthName(report.month)}
          </h2>
          <Link href={href({ month: shift(1) })} aria-label={text.common.views.nextMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRightIcon />
          </Link>
          {report.month !== today.slice(0, 7) && (
            <Link href={href({ month: today.slice(0, 7) })} className={buttonVariants({ variant: "ghost" })}>
              {text.common.views.thisMonth}
            </Link>
          )}
        </div>
        <ChoiceSelect<string>
          id="report-person"
          aria-label={t.person}
          value={report.person ?? "all"}
          onValueChange={(value) => router.push(href({ person: value === "all" ? null : (value as Person) }))}
          choices={[{ value: "all", label: t.everyone }, ...persons.map((p) => ({ value: p, label: text.people[p] }))]}
          className={phone ? "w-full" : "ml-auto w-40"}
        />
      </div>

      <Tabs value={tab} onValueChange={(value) => pick(value as ReportTab)}>
        <div className="overflow-x-auto">
          <TabsList aria-label={t.title}>
            {reportTabs.map((key) => (
              <TabsTrigger key={key} value={key}>
                {t.tabs[key]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      {tab === "cashflow" && (
        <section aria-label={t.tabs.cashflow} className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            {(["income", "expense", "net"] as const).map((key) => (
              <div key={key} className="flex flex-col gap-1 rounded-xl border p-3 md:p-4">
                <span className="text-xs text-muted-foreground md:text-sm">{t[key]}</span>
                <Amount format={format} value={report.cashflow.totals[key]} className={cn("text-sm font-semibold md:text-lg", key === "net" && report.cashflow.totals.net < 0 && "text-destructive")} />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 rounded-xl border p-4">
            <h3 className="font-heading text-base font-semibold">{t.byMonth}</h3>
            <FlowChart
              points={report.cashflow.series.map((p) => ({ month: p.month, in: p.income, out: p.expense }))}
              currency="IDR"
              format={format}
              locale={locale}
              text={text.charts}
              labels={{ in: t.income, out: t.expense }}
            />
          </div>
          <Table
            head={[t.month, t.income, t.expense, t.net]}
            rows={[...report.cashflow.series].reverse().map((p) => ({
              key: p.month,
              cells: [monthName(p.month, "short"), <Amount format={format} key="i" value={p.income} />, <Amount format={format} key="e" value={p.expense} />, <Amount format={format} key="n" value={p.net} className={cn(p.net < 0 && "text-destructive")} />],
            }))}
          />
        </section>
      )}

      {tab === "categories" && (
        <section aria-label={t.tabs.categories} className="flex flex-col gap-4">
          {(["expense", "income"] as const).map((side) => (
            <div key={side} className="flex flex-col gap-2">
              <h3 className="font-heading text-base font-semibold">{t[side]}</h3>
              {report.categories[side].length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.empty}</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-xl border">
                  {report.categories[side].map((line) => {
                    const change = line.previous === 0 ? null : (line.amount - line.previous) / line.previous;
                    const used = line.budget ? line.amount / line.budget : null;
                    return (
                      <li key={line.categoryAppId} className="flex flex-col gap-1.5 px-4 py-3 text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-medium">{line.name}</span>
                          <Amount format={format} value={line.amount} />
                        </div>
                        {used !== null && (
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div className={cn("h-full rounded-full", used > 1 ? "bg-destructive" : "bg-primary")} style={{ width: `${Math.min(used, 1) * 100}%` }} />
                          </div>
                        )}
                        <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                          <span>
                            {t.previous} <Amount format={format} value={line.previous} />
                            {change !== null && ` (${change > 0 ? "+" : ""}${Math.round(change * 100)}%)`}
                          </span>
                          {side === "expense" && (
                            <span className={cn(used !== null && used > 1 && "text-destructive")}>
                              {line.budget ? (
                                <>
                                  {t.ofBudget.replace("{percent}", `${Math.round(used! * 100)}%`)} · <Amount format={format} value={line.budget} />
                                </>
                              ) : (
                                t.noBudget
                              )}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {tab === "accounts" &&
        (report.accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.empty}</p>
        ) : (
          <Table
            head={[t.account, t.income, t.expense, t.net]}
            rows={report.accounts.map((a) => ({
              key: a.accountAppId,
              cells: [a.name, <Amount format={format} key="i" value={a.income} />, <Amount format={format} key="e" value={a.expense} />, <Amount format={format} key="n" value={a.net} className={cn(a.net < 0 && "text-destructive")} />],
            }))}
          />
        ))}

      {tab === "events" &&
        (report.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.emptyEvents}</p>
        ) : (
          <Table
            head={[t.event, t.thisMonth, t.window, t.budget]}
            rows={report.events.map((e) => ({
              key: e.analyticsAccountAppId,
              cells: [e.name, <Amount format={format} key="m" value={e.month} />, <Amount format={format} key="w" value={e.window} />, e.budget ? <Amount format={format} key="b" value={e.budget} /> : "—"],
            }))}
          />
        ))}

      {tab === "wealth" && (
        <section aria-label={t.tabs.wealth} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-xl border p-4">
            <span className="text-sm text-muted-foreground">{t.wealthNow}</span>
            <Amount format={format} value={report.wealth.value} className="text-2xl font-semibold" />
            <span className="text-xs text-muted-foreground">{t.wealthNote}</span>
            {report.person && <span className="text-xs text-muted-foreground">{t.wealthHousehold}</span>}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-heading text-base font-semibold">{t.byAccount}</h3>
            <BarList
              lines={[
                ...report.wealth.byAccount.map((a) => ({ key: a.accountAppId, name: a.name, value: a.value })),
                ...(report.wealth.debts !== 0 ? [{ key: "debts", name: t.openDebts, value: report.wealth.debts }] : []),
              ]}
              amount={(value) => <Amount format={format} value={value} />}
            />
          </div>
          <Table
            head={[t.month, t.tabs.wealth, t.change]}
            rows={[...report.wealth.series].reverse().map((p, i, all) => {
              const before = all[i + 1]?.value;
              return {
                key: p.month,
                cells: [
                  monthName(p.month, "short"),
                  <Amount format={format} key="v" value={p.value} />,
                  before === undefined ? "—" : <Amount format={format} key="c" value={p.value - before} className={cn(p.value < before && "text-destructive")} />,
                ],
              };
            })}
          />
        </section>
      )}
      {report.foreign && <p className="text-xs text-muted-foreground">{t.rateNote}</p>}
    </div>
  );
}

/** An amount in rupiah, its sen small (DESIGN.md §3). */
function Amount({ value, format, className }: { value: number; format: NumberFormat; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>
      <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>
    </span>
  );
}

/** A plain table of numbers: the first column is the name, the rest are right-aligned amounts. */
function Table({ head, rows }: { head: string[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("px-3 py-2 font-medium", i === 0 ? "text-left" : "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, i) => (
                <td key={i} className={cn("px-3 py-2", i === 0 ? "text-left" : "text-right whitespace-nowrap")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Lines sorted by value with a bar for each, the largest full; a line below zero is red. */
function BarList({ lines, amount }: { lines: { key: string; name: string; value: number }[]; amount: (value: number) => React.ReactNode }) {
  const largest = Math.max(1, ...lines.map((l) => Math.abs(l.value)));
  return (
    <ul className="flex flex-col gap-2 rounded-xl border p-4">
      {lines.map((line) => (
        <li key={line.key} className="flex flex-col gap-1 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate">{line.name}</span>
            <span className={cn(line.value < 0 && "text-destructive")}>{amount(line.value)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className={cn("h-full rounded-full", line.value < 0 ? "bg-destructive" : "bg-primary")} style={{ width: `${(Math.abs(line.value) / largest) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
