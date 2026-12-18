import { cn } from "cn";
import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { Money, SenText } from "@/components/money";
import { localizePath } from "@/lib/i18n/config";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { intlLocales } from "@/lib/i18n/config";
import type { DashboardData } from "./dashboard.data";
import { BudgetMeter, Sparkline, StatTile } from "./dashboard-cards";
import { trendRatio } from "./dashboard.rules";
import { RunningNetChart, RunningNetDetails } from "./running-net-chart";

// Home's numbers: the stat tiles and the month's net (split from dashboard-parts.tsx).

/** The one bold element: this month's net (DESIGN.md §2). */
export function NetPanel({ data, className }: { data: DashboardData; className?: string }) {
  const t = data.messages.dashboard;
  return (
    <section
      aria-labelledby="dash-net"
      className={`flex flex-col gap-4 rounded-2xl bg-secondary p-5 text-secondary-foreground ${className ?? ""}`}
    >
      <div className="flex flex-col gap-1">
        <h2 id="dash-net" className="text-sm">
          {t.netOf.replace("{month}", data.month)}
        </h2>
        <Money
          amount={data.net}
          currency="IDR"
          format={data.format}
          signed
          className="font-heading text-[28px] leading-tight font-semibold lg:text-[32px]"
        />
        {data.income === 0 && data.expense === 0 && <p className="text-xs text-muted-foreground">{t.monthEmpty}</p>}
      </div>
      {(data.income !== 0 || data.expense !== 0) && (
        <RunningNetChart
          points={data.running}
          days={data.daysInMonth}
          today={data.dayOfMonth}
          todayLabel={data.messages.transactions.today}
          format={data.format}
          locale={intlLocales[data.locale]}
        />
      )}
      {/* the day-by-day numbers wait in the ⋮ after the two totals (owner 2026-12-08, audit 011) */}
      <div className="flex items-start gap-2 border-t border-foreground/10 pt-4">
      <dl className="grid flex-1 grid-cols-2 gap-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{t.income}</dt>
          <dd>
            <Money amount={data.income} currency="IDR" format={data.format} tone="income" signed className="text-sm font-medium" />
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{t.expense}</dt>
          <dd>
            <Money amount={-data.expense} currency="IDR" format={data.format} tone="expense" className="text-sm font-medium" />
          </dd>
        </div>
      </dl>
      {(data.income !== 0 || data.expense !== 0) && (
        <RunningNetDetails
          points={data.running}
          format={data.format}
          locale={intlLocales[data.locale]}
          title={t.running}
          dayLabel={t.runningDay}
          label={data.messages.accounts.charts.showTable}
          menuLabel={data.messages.common.moreOptions.replace("{name}", t.netOf.replace("{month}", data.month))}
        />
      )}
      </div>
    </section>
  );
}

/**
 * The four stat tiles (owner 2026-12-07, the draft's KPI row): net worth, card debt, bills this week, budget
 * used. `moneyClassName` goes to the two money tiles only: on a phone they take the full width, because a
 * balance with sen does not fit half of it, and the count and the percentage share a row (audit 009 #1).
 */
export function StatTiles({
  data,
  className,
  moneyClassName,
  actionsFirst = false,
  short = false,
}: {
  data: DashboardData;
  className?: string;
  moneyClassName?: string;
  /** Bills and Budget before the two money tiles: on a phone, what needs doing this week comes first (audit 2026-12-16). */
  actionsFirst?: boolean;
  /** Wealth and Card debt in short amounts (`Rp 3,8 jt`), so two fit side by side on a phone (audit 014 R1, owner 2026-12-18). */
  short?: boolean;
}) {
  const t = data.messages.dashboard.stats;
  const idr = (amount: number) => formatMoney(amount, "IDR", data.format);
  const { wealth, cards, bills, budget } = data;
  const day = new Intl.DateTimeFormat(intlLocales[data.locale], { day: "numeric", month: "short", timeZone: "UTC" });
  const share = budget && budget.budget > 0 ? budget.spent / budget.budget : null;
  // the meter's mark: how far the month is
  const pace = t.budgetPace.replace("{day}", String(data.dayOfMonth)).replace("{days}", String(data.daysInMonth));
  // a short amount, its whole value kept for a screen reader
  const amountOf = (amount: number) =>
    short ? (
      <span aria-label={idr(amount)} className="whitespace-nowrap tabular-nums">
        {formatMoneyShort(amount, "IDR", data.format, intlLocales[data.locale])}
      </span>
    ) : (
      <Money amount={amount} currency="IDR" format={data.format} />
    );
  const netTile = (
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.netWorth}
        value={amountOf(wealth.now)}
        detail={wealth.change === null ? "" : <Trend change={wealth.change} now={wealth.now} data={data} />}
        chart={<Sparkline points={wealth.points} />}
        href={localizePath(data.locale, "/accounts")}
      />
  );
  const cardTile = (
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.cardDebt}
        value={amountOf(cards.owed)}
        // a card can owe without a due day: then it asks for the day instead of saying nothing is owed (audit 2026-12-16)
        detail={cards.next ? t.cardNext.replace("{date}", day.format(new Date(`${cards.next.due}T00:00:00Z`))).replace("{name}", cards.next.name) : cards.owed > 0 ? t.cardNoDay : t.cardNone}
        href={localizePath(data.locale, "/accounts")}
      />
  );
  const billsTile = (
      <StatTile
        className={className}
        label={t.bills}
        value={bills.count}
        // every tile opens its page, so Bills and Budget are one tap from Home on a phone too (audit 2026-12-16)
        href={localizePath(data.locale, "/recurring")}
        problem={bills.overdue > 0}
        detail={bills.overdue > 0 ? t.billsOverdue.replace("{count}", String(bills.overdue)) : bills.count > 0 ? <SenText format={data.format}>{t.billsTotal.replace("{amount}", idr(bills.amount))}</SenText> : t.billsNone}
      />
  );
  const budgetTile = (
      <StatTile
        className={className}
        label={t.budget}
        href={localizePath(data.locale, "/budget")}
        value={share === null ? "–" : new Intl.NumberFormat(intlLocales[data.locale], { style: "percent" }).format(share)}
        problem={share !== null && share > 1}
        chart={
          budget && budget.budget > 0 ? (
            <BudgetMeter
              spent={budget.spent}
              budget={budget.budget}
              day={data.dayOfMonth}
              days={data.daysInMonth}
              label={t.budget}
              valueText={`${t.budgetOf.replace("{spent}", idr(budget.spent)).replace("{budget}", idr(budget.budget))}, ${pace}`}
            />
          ) : undefined
        }
        detail={
          budget ? (
            <>
              <SenText format={data.format}>{t.budgetOf.replace("{spent}", idr(budget.spent)).replace("{budget}", idr(budget.budget))}</SenText> · <span className="whitespace-nowrap">{pace}</span>
            </>
          ) : (
            t.budgetNone
          )
        }
      />
  );
  return actionsFirst ? (
    <>
      {billsTile}
      {budgetTile}
      {netTile}
      {cardTile}
    </>
  ) : (
    <>
      {netTile}
      {cardTile}
      {billsTile}
      {budgetTile}
    </>
  );
}

/**
 * Net worth against the month's start: an arrow, the amount and the percentage, green when it grew and rose
 * when it fell, then "this month" (owner 2026-12-10, was the arrow and percentage alone, audit 011). The
 * percentage only when the month started above zero (redesign stage 4).
 */
function Trend({ change, now, data }: { change: number; now: number; data: DashboardData }) {
  const t = data.messages.dashboard.stats;
  // no percent against a start at or below zero: it would say nothing (trendRatio)
  const ratio = trendRatio(change, now);
  const percent = ratio === null ? null : new Intl.NumberFormat(intlLocales[data.locale], { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(ratio);
  const tone = change > 0 ? "income" : change < 0 ? "expense" : "plain";
  const Icon = change > 0 ? TrendingUpIcon : change < 0 ? TrendingDownIcon : MinusIcon;
  // "{amount} this month" in every language: the amount drawn in its place, the words around it as they are
  const [before = "", after = ""] = t.thisMonth.split("{amount}");
  const color = tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : "";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <Icon aria-hidden className={cn("size-4 shrink-0", color)} />
      {before.trim() && <span>{before.trim()}</span>}
      <Money amount={change} currency="IDR" format={data.format} tone={tone} signed />
      {percent !== null && <span className={cn("tabular-nums", color)}>({percent})</span>}
      {after.trim() && <span>{after.trim()}</span>}
    </span>
  );
}
