import { BellIcon } from "lucide-react";
import { TitleWithTip } from "@/components/info-tip";
import { cn } from "cn";
import Link from "next/link";
import { ChevronRightIcon, MinusIcon, RefreshCwIcon, TrendingDownIcon, TrendingUpIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Money, SenText } from "@/components/money";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { signOf } from "@/lib/domain";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { SyncNotice as SyncNoticeData } from "@/features/sync";
import { getColorByString } from "@/lib/utils/color";
import type { AccountWithBalance } from "@/features/accounts";
import { dayLabel, toneOf } from "@/features/transactions";
import { formatMoney } from "@/lib/money";
import { intlLocales } from "@/lib/i18n/config";
import { FlowChart } from "@/features/accounts/account-charts-lazy";
import type { DashboardData, RecentEntry } from "./dashboard.data";
import { AttentionList, BudgetMeter, SpendingAll, SpendingMap, Sparkline, StatTile } from "./dashboard-cards";
import { RunningNetChart, RunningNetDetails } from "./running-net-chart";
import { Shortcuts as ShortcutsCard } from "./shortcuts";
import { PayButton } from "./home-entry";
import { doneButton, itemTitle } from "./reminder-slots";

// The pieces Home's phone and desktop layouts share (DESIGN.md §5). Server components only.

export function Greeting({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <header className="flex flex-col gap-0.5">
      <p className="text-sm text-muted-foreground">{t.greeting.replace("{name}", data.firstName)}</p>
      <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
    </header>
  );
}

/** Phone only: the way to Notifications, with how many reminders are still unread (antislop audit 012 #1). */
export function NotificationBell({ data }: { data: DashboardData }) {
  const unread = data.attention.filter((item) => item.kind !== "budget" && item.reminder?.unread).length;
  const name = data.messages.nav.items.notifications;
  return (
    <Link
      href={localizePath(data.locale, "/notifications")}
      aria-label={unread ? `${name}: ${data.messages.dashboard.unreadCount.replace("{count}", String(unread))}` : name}
      className="relative flex size-11 shrink-0 items-center justify-center rounded-full border bg-card outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BellIcon className="size-5" aria-hidden />
      {unread > 0 && (
        <span aria-hidden className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-xs font-medium text-background tabular-nums">
          {unread}
        </span>
      )}
    </Link>
  );
}

/** Admins only: the sync with the spreadsheets needs a look (features/sync/sync.rules.ts), with the way to Settings. */
export function SyncNotice({ data }: { data: DashboardData }) {
  if (!data.syncNotice) return null;
  return <SyncNoticeView notice={data.syncNotice} t={data.messages.dashboard.sync} locale={data.locale} canOpenLog={data.canOpenLog} />;
}

/**
 * The notice itself, on Home and on the notifications page. Each one says what to do (owner 2026-12-09):
 * the button goes where it is done.
 */
export function SyncNoticeView({
  notice,
  t,
  locale,
  canOpenLog,
}: {
  notice: SyncNoticeData;
  t: DashboardData["messages"]["dashboard"]["sync"];
  locale: Locale;
  canOpenLog: boolean;
}) {
  if (notice.kind === "errors") {
    return (
      <Alert variant="destructive" role="alert">
        <TriangleAlertIcon aria-hidden />
        <AlertTitle>{t.titleErrors}</AlertTitle>
        <AlertDescription>{t.errors.replace("{count}", String(notice.count))}</AlertDescription>
        {canOpenLog && (
          <AlertAction>
            <Link href={localizePath(locale, "/settings/developer")} className={buttonVariants({ variant: "outline" })}>
              {t.openLog}
            </Link>
          </AlertAction>
        )}
      </Alert>
    );
  }
  const text =
    notice.kind === "writes"
      ? t.writesGaveUp.replace("{gaveUp}", String(notice.gaveUp))
      : notice.kind === "failed"
      ? t.failed.replace("{tabs}", notice.tabs.join(", "))
      : notice.kind === "stuck" || notice.kind === "dropsSkipped"
        ? t[notice.kind].replace("{count}", String(notice.count))
        : notice.kind === "stale"
          ? t.stale.replace("{hours}", String(notice.hours))
          : t.notImported;
  const problem = notice.kind !== "notImported";
  return (
    <Alert variant={problem ? "destructive" : "default"} role={problem ? "alert" : "status"}>
      {problem ? <TriangleAlertIcon aria-hidden /> : <RefreshCwIcon aria-hidden />}
      <AlertTitle>{notice.kind === "writes" ? t.titleWrites : problem ? t.titleProblem : t.titleImport}</AlertTitle>
      <AlertDescription>{text}</AlertDescription>
      <AlertAction>
        <Link href={localizePath(locale, "/settings/spreadsheets")} className={buttonVariants({ variant: "outline" })}>
          {t.open}
        </Link>
      </AlertAction>
    </Alert>
  );
}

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

/** Phone only: the shortcuts card with its title and See more (features/dashboard/shortcuts.tsx). */
export function Shortcuts({ data }: { data: DashboardData }) {
  const { messages: m } = data;
  return (
    <ShortcutsCard
      locale={data.locale}
      text={{
        title: m.dashboard.shortcuts,
        seeMore: m.dashboard.seeMore,
        add: m.dashboard.shortcutsAdd,
        open: m.dashboard.shortcutsOpen,
        close: m.common.close,
        labels: {
          expense: m.dashboard.addExpense,
          income: m.dashboard.addIncome,
          transfer: m.dashboard.transfer,
          recurring: m.nav.items.recurring,
          budget: m.nav.items.budget,
          debts: m.nav.items.debts,
          fuel: m.nav.items.fuel,
          maintenance: m.nav.items.maintenance,
          todo: m.nav.items.todo,
          dates: m.nav.items.importantDates,
        },
      }}
    />
  );
}

export function SectionHeader({
  id,
  title,
  href,
  more,
  children,
  tip,
  aboutLabel,
  soon,
  action,
}: {
  id: string;
  title: string;
  /** "See all" and where it goes; a card whose page is not built yet has none. */
  href?: string;
  more?: string;
  children?: React.ReactNode;
  /** An explanation, in an info tip after the title (Clean screens, DESIGN.md §5). */
  tip?: string;
  aboutLabel?: string;
  /** A See all whose page is not built yet: shown, disabled, with this reason. */
  soon?: string;
  /** A control of the card's own in "See all"'s place. */
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <TitleWithTip as="h2" id={id} title={title} tip={tip} aboutLabel={aboutLabel ?? title} className="font-heading text-base font-semibold" />
        {children}
      </div>
      {action}
      {!href && soon && more && (
        <span aria-disabled="true" title={soon} className="-my-2 flex min-h-11 cursor-not-allowed items-center gap-0.5 px-2 text-sm text-muted-foreground">
          {more}
          <span className="sr-only">({soon})</span>
          <ChevronRightIcon className="size-4" />
        </span>
      )}
      {href && (
        <Link
          href={href}
          className="-my-2 flex min-h-11 items-center gap-0.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {more}
          <ChevronRightIcon className="size-4" />
        </Link>
      )}
    </div>
  );
}

/** The accounts' header: title and "See all"; no sum of the accounts, Wealth is the one total (owner 2026-12-08). */
export function AccountsHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader id="dash-accounts" title={t.accounts} href={localizePath(data.locale, "/accounts")} more={t.seeAll} />
  );
}

/** The accounts as a short list, the largest balances first; See all opens Accounts (owner 2026-12-08: no strip of cards). */
export function AccountList({ data, framed = true, limit = 5 }: { data: DashboardData; framed?: boolean; limit?: number }) {
  return (
    <ul className={`flex flex-col divide-y ${framed ? "rounded-xl border bg-card" : ""}`}>
      {data.active.slice(0, limit).map((account) => (
        <AccountRow key={account.appId} account={account} data={data} />
      ))}
    </ul>
  );
}

/** Each row's bar is its share of Wealth; the list has no "Other" row (owner 2026-12-08, audit 011). */
function AccountRow({ account, data }: { account: AccountWithBalance; data: DashboardData }) {
  const wealth = data.wealth.now;
  const share = wealth > 0 && account.balanceIdr !== null && account.balanceIdr > 0 ? account.balanceIdr / wealth : 0;
  const percent = new Intl.NumberFormat(intlLocales[data.locale], { style: "percent", maximumFractionDigits: 1 }).format(share);
  return (
    <li>
      <Link
        href={localizePath(data.locale, `/accounts/${account.appId}`)}
        className="flex min-h-11 flex-col gap-1.5 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
      >
        <span className="flex items-center justify-between gap-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-sm font-medium">{account.name}</span>
            <span className="truncate text-xs text-muted-foreground">{data.messages.accountTypes[account.type]}</span>
          </span>
          <Money amount={account.balance} currency={account.currency} format={data.format} className="text-sm" />
        </span>
        <span className="flex items-center gap-2">
          <span
            role="meter"
            aria-label={data.messages.dashboard.ofWealth.replace("{name}", account.name)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
            aria-valuetext={percent}
            className="block h-1.5 flex-1 rounded-full bg-muted"
          >
            <span className="block h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
          </span>
          <span aria-hidden className="w-12 text-right text-xs text-muted-foreground tabular-nums">
            {percent}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function RecentHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return <SectionHeader id="dash-recent" title={t.recent} href={localizePath(data.locale, "/transactions")} more={t.seeAll} />;
}

export function RecentList({ data, framed = true }: { data: DashboardData; framed?: boolean }) {
  return (
    <ul className={`flex flex-col divide-y ${framed ? "rounded-xl border bg-card" : ""}`}>
      {data.latest.map((item) => (
        <RecentRow key={item.entry.appId} item={item} data={data} />
      ))}
    </ul>
  );
}

function RecentRow({ item, data }: { item: RecentEntry; data: DashboardData }) {
  const { entry, type } = item;
  const { messages } = data;
  const person = messages.people[entry.person];
  const signed = type ? signOf(type) * entry.amount : -entry.amount;
  const second = [dayLabel(entry.date, data.today, messages.transactions), entry.description || item.accountName]
    .filter(Boolean)
    .join(" · ");
  return (
    <li>
      <Link
        href={localizePath(data.locale, `/transactions?open=${entry.appId}`)}
        className="flex min-h-14 items-center gap-3 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
      >
        <Avatar size="sm" aria-hidden>
          <AvatarFallback style={getColorByString(person).style}>{person.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{item.categoryName}</span>
          <span className="truncate text-xs text-muted-foreground">{second}</span>
        </span>
        <Money amount={signed} currency={item.currency} format={data.format} tone={toneOf(type)} signed className="text-sm" />
      </Link>
    </li>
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
}: {
  data: DashboardData;
  className?: string;
  moneyClassName?: string;
  /** Bills and Budget before the two money tiles: on a phone, what needs doing this week comes first (audit 2026-12-16). */
  actionsFirst?: boolean;
}) {
  const t = data.messages.dashboard.stats;
  const idr = (amount: number) => formatMoney(amount, "IDR", data.format);
  const { wealth, cards, bills, budget } = data;
  const day = new Intl.DateTimeFormat(intlLocales[data.locale], { day: "numeric", month: "short", timeZone: "UTC" });
  const share = budget && budget.budget > 0 ? budget.spent / budget.budget : null;
  // the meter's mark: how far the month is
  const pace = t.budgetPace.replace("{day}", String(data.dayOfMonth)).replace("{days}", String(data.daysInMonth));
  const netTile = (
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.netWorth}
        value={<Money amount={wealth.now} currency="IDR" format={data.format} />}
        detail={wealth.change === null ? "" : <Trend change={wealth.change} now={wealth.now} data={data} />}
        chart={<Sparkline points={wealth.points} />}
        href={localizePath(data.locale, "/accounts")}
      />
  );
  const cardTile = (
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.cardDebt}
        value={<Money amount={cards.owed} currency="IDR" format={data.format} />}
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

export function CashFlowHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader id="dash-flow" title={t.cashFlow} href={localizePath(data.locale, "/transactions")} more={t.seeAll} tip={t.cashFlowHint} aboutLabel={data.messages.common.aboutTip.replace("{title}", t.cashFlow)} />
  );
}

/** Income against expenses in IDR by month, as many months as the card is wide: the accounts' month chart, loaded after the page. */
export function CashFlowChart({ data }: { data: DashboardData }) {
  return (
    <FlowChart
      points={data.cashFlow}
      currency="IDR"
      format={data.format}
      locale={intlLocales[data.locale]}
      text={data.messages.accounts.charts}
      labels={{ in: data.messages.dashboard.income, out: data.messages.dashboard.expense }}
    />
  );
}

export function SpendingHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader
      id="dash-spending"
      title={t.spending.title}
      action={
        data.spending.rows.length > 0 && (
          <SpendingAll rows={data.spending.rows} format={data.format} locale={intlLocales[data.locale]} text={t.spending} label={t.seeAll} />
        )
      }
    >
      <Money amount={data.spending.total} currency="IDR" format={data.format} className="text-xs text-muted-foreground" />
    </SectionHeader>
  );
}

export function Spending({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard.spending;
  if (data.spending.rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <SpendingMap
      rows={data.spending.rows}
      format={data.format}
      locale={intlLocales[data.locale]}
      text={t}
      pace={data.dayOfMonth / data.daysInMonth}
    />
  );
}

/** Needs attention's See all opens the notifications page (owner 2026-12-09). */
export function AttentionHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return <SectionHeader id="dash-attention" title={t.attention.title} href={localizePath(data.locale, "/notifications")} more={t.seeAll} />;
}

export function Attention({ data }: { data: DashboardData }) {
  return (
    <AttentionList
      items={data.attention}
      format={data.format}
      locale={intlLocales[data.locale]}
      text={data.messages.dashboard.attention}
      payButton={(bill) => <PayButton bill={bill} label={data.messages.dashboard.attention.pay} />}
      doneButton={doneButton(data.messages.dashboard.attention.done, data.messages.errors.STORAGE)}
      title={itemTitle(data.locale)}
    />
  );
}

/**
 * Net worth against the month's start: an arrow, the amount and the percentage, green when it grew and rose
 * when it fell, then "this month" (owner 2026-12-10, was the arrow and percentage alone, audit 011).
 */
function Trend({ change, now, data }: { change: number; now: number; data: DashboardData }) {
  const t = data.messages.dashboard.stats;
  const start = now - change;
  const ratio = start !== 0 ? change / Math.abs(start) : 0;
  const percent = new Intl.NumberFormat(intlLocales[data.locale], { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(ratio);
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
      <span className={cn("tabular-nums", color)}>({percent})</span>
      {after.trim() && <span>{after.trim()}</span>}
    </span>
  );
}
