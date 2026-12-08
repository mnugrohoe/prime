import { cn } from "cn";
import Link from "next/link";
import { ArrowLeftRightIcon, ChevronRightIcon, ListIcon, ReceiptTextIcon, RefreshCwIcon, TriangleAlertIcon, WalletIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Money } from "@/components/money";
import { AccountCard } from "@/components/account-card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { signOf } from "@/lib/domain";
import { localizePath } from "@/lib/i18n/config";
import { getColorByString } from "@/lib/utils/color";
import { cardLines, type AccountWithBalance } from "@/features/accounts";
import { dayLabel, toneOf } from "@/features/transactions";
import { formatMoney } from "@/lib/money";
import { intlLocales } from "@/lib/i18n/config";
import { FlowChart } from "@/features/accounts/account-charts-lazy";
import type { DashboardData, RecentEntry } from "./dashboard.data";
import { AttentionList, BudgetMeter, SpendingList, Sparkline, StatTile } from "./dashboard-cards";
import { RunningNetChart } from "./running-net-chart";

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

/** Admins only: the sync with the spreadsheets needs a look (features/sync/sync.rules.ts), with the way to Settings. */
export function SyncNotice({ data }: { data: DashboardData }) {
  const notice = data.syncNotice;
  if (!notice) return null;
  const t = data.messages.dashboard.sync;
  const text =
    notice.kind === "failed"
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
      <AlertTitle>{problem ? t.titleProblem : t.titleImport}</AlertTitle>
      <AlertDescription>{text}</AlertDescription>
      <AlertAction>
        <Link href={localizePath(data.locale, "/settings/spreadsheets")} className={buttonVariants({ variant: "outline" })}>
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
          label={t.running}
          dayLabel={t.runningDay}
          tableLabel={data.messages.accounts.charts.showTable}
        />
      )}
      <dl className="grid grid-cols-2 gap-3 border-t border-foreground/10 pt-4">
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
    </section>
  );
}

/** Phone only: four big shortcuts, as a banking app's home has: two actions that open the form on
 *  Transactions (antislop audit 004 #6, owner 2026-12-05), then two pages. The desktop has the sidebar. */
export function Shortcuts({ data }: { data: DashboardData }) {
  const { messages, locale } = data;
  const items = [
    { key: "expense", url: "/transactions?add=EXPENSE", icon: <ReceiptTextIcon />, label: messages.dashboard.addExpense },
    { key: "transfer", url: "/transactions?add=TRANSFER", icon: <ArrowLeftRightIcon />, label: messages.dashboard.transfer },
    { key: "transactions", url: "/transactions", icon: <ListIcon />, label: messages.nav.items.transactions },
    { key: "accounts", url: "/accounts", icon: <WalletIcon />, label: messages.nav.items.accounts },
  ];
  return (
    <nav aria-label={messages.dashboard.shortcuts}>
      <ul className="grid grid-cols-4 gap-2">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={localizePath(locale, item.url)}
              className="group/short flex flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl border bg-card text-primary transition-colors group-hover/short:bg-accent [&_svg]:size-5">
                {item.icon}
              </span>
              <span className="line-clamp-2">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SectionHeader({
  id,
  title,
  href,
  more,
  children,
}: {
  id: string;
  title: string;
  /** "See all" and where it goes; a card whose page is not built yet has none. */
  href?: string;
  more?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="font-heading text-base font-semibold">
          {title}
        </h2>
        {children}
      </div>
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

/** The accounts' header: title, the total in IDR and "See all". */
export function AccountsHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader id="dash-accounts" title={t.accounts} href={localizePath(data.locale, "/accounts")} more={t.seeAll}>
      <Money amount={data.total} currency="IDR" format={data.format} className="text-xs text-muted-foreground" />
    </SectionHeader>
  );
}

/** Phone: the accounts as payment cards in a sideways strip (DESIGN.md §9). */
export function AccountStrip({ data }: { data: DashboardData }) {
  const { messages } = data;
  return (
    <ul className="flex scroll-px-4 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
      {data.active.map((account) => (
        <li key={account.appId} className="w-[min(18rem,80vw)] shrink-0 snap-start">
          <Link
            href={localizePath(data.locale, `/accounts/${account.appId}`)}
            className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <AccountCard
              account={account}
              format={data.format}
              label={messages.accounts.balance}
              typeLabel={messages.accountTypes[account.type]}
              {...cardLines(account, messages, data.format, null)}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Desktop: the accounts as a plain list beside the latest entries. */
export function AccountList({ data, framed = true }: { data: DashboardData; framed?: boolean }) {
  return (
    <ul className={`flex flex-col divide-y ${framed ? "rounded-xl border bg-card" : ""}`}>
      {data.active.map((account) => (
        <AccountRow key={account.appId} account={account} data={data} />
      ))}
    </ul>
  );
}

function AccountRow({ account, data }: { account: AccountWithBalance; data: DashboardData }) {
  return (
    <li>
      <Link
        href={localizePath(data.locale, `/accounts/${account.appId}`)}
        className="flex min-h-11 items-center justify-between gap-4 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{account.name}</span>
          <span className="truncate text-xs text-muted-foreground">{data.messages.accountTypes[account.type]}</span>
        </span>
        <Money amount={account.balance} currency={account.currency} format={data.format} className="text-sm" />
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
export function StatTiles({ data, className, moneyClassName }: { data: DashboardData; className?: string; moneyClassName?: string }) {
  const t = data.messages.dashboard.stats;
  const idr = (amount: number) => formatMoney(amount, "IDR", data.format);
  const { wealth, cards, bills, budget } = data;
  const day = new Intl.DateTimeFormat(intlLocales[data.locale], { day: "numeric", month: "short", timeZone: "UTC" });
  const share = budget && budget.budget > 0 ? budget.spent / budget.budget : null;
  // the meter's mark: how far the month is
  const pace = t.budgetPace.replace("{day}", String(data.dayOfMonth)).replace("{days}", String(data.daysInMonth));
  return (
    <>
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.netWorth}
        value={<Money amount={wealth.now} currency="IDR" format={data.format} />}
        detail={wealth.change === null ? "" : t.thisMonth.replace("{amount}", `${wealth.change > 0 ? "+" : ""}${formatMoney(wealth.change, "IDR", data.format)}`)}
        chart={<Sparkline points={wealth.points} />}
        href={localizePath(data.locale, "/accounts")}
      />
      <StatTile
        className={cn(className, moneyClassName)}
        label={t.cardDebt}
        value={<Money amount={cards.owed} currency="IDR" format={data.format} />}
        detail={cards.next ? t.cardNext.replace("{date}", day.format(new Date(`${cards.next.due}T00:00:00Z`))).replace("{name}", cards.next.name) : t.cardNone}
        href={localizePath(data.locale, "/accounts")}
      />
      <StatTile
        className={className}
        label={t.bills}
        value={bills.count}
        problem={bills.overdue > 0}
        detail={bills.overdue > 0 ? t.billsOverdue.replace("{count}", String(bills.overdue)) : bills.count > 0 ? t.billsTotal.replace("{amount}", idr(bills.amount)) : t.billsNone}
      />
      <StatTile
        className={className}
        label={t.budget}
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
              {t.budgetOf.replace("{spent}", idr(budget.spent)).replace("{budget}", idr(budget.budget))} · <span className="whitespace-nowrap">{pace}</span>
            </>
          ) : (
            t.budgetNone
          )
        }
      />
    </>
  );
}

export function CashFlowHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader id="dash-flow" title={t.cashFlow} href={localizePath(data.locale, "/transactions")} more={t.seeAll}>
      <p className="text-xs text-muted-foreground">{t.cashFlowHint}</p>
    </SectionHeader>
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
    <SectionHeader id="dash-spending" title={t.spending.title} href={localizePath(data.locale, "/transactions")} more={t.seeAll}>
      <Money amount={data.spending.total} currency="IDR" format={data.format} className="text-xs text-muted-foreground" />
    </SectionHeader>
  );
}

export function Spending({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard.spending;
  if (data.spending.rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{t.empty}</p>;
  return <SpendingList rows={data.spending.rows} other={data.spending.other} format={data.format} text={t} />;
}

/** Needs attention has no page of its own yet: no "See all". */
export function AttentionHeader({ data }: { data: DashboardData }) {
  return <SectionHeader id="dash-attention" title={data.messages.dashboard.attention.title} />;
}

export function Attention({ data }: { data: DashboardData }) {
  return <AttentionList items={data.attention} format={data.format} locale={intlLocales[data.locale]} text={data.messages.dashboard.attention} />;
}
