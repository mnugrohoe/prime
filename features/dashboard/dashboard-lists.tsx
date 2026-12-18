import Link from "next/link";
import { Money } from "@/components/money";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { signOf } from "@/lib/domain";
import { localizePath } from "@/lib/i18n/config";
import { getColorByString } from "@/lib/utils/color";
import type { AccountWithBalance } from "@/features/accounts";
import { dayLabel, toneOf } from "@/features/transactions";
import { intlLocales } from "@/lib/i18n/config";
import { FlowChart } from "@/features/accounts/account-charts-lazy";
import type { DashboardData, RecentEntry } from "./dashboard.data";
import { AttentionList, SpendingAll, SpendingMap } from "./dashboard-cards";
import { PayButton } from "./home-entry";
import { doneButton, itemTitle } from "./reminder-slots";
import { SectionHeader } from "./dashboard-parts";
import { moneyShare } from "./dashboard.rules";

// Home's cards with a list or a chart: accounts, latest entries, cash flow, spending, needs attention (split from dashboard-parts.tsx).

/** The accounts' header: title and "See all"; no sum of the accounts, Wealth is the one total (owner 2026-12-08). */
export function AccountsHeader({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <SectionHeader id="dash-accounts" title={t.accounts} href={localizePath(data.locale, "/accounts")} more={t.seeAll} />
  );
}

/** The accounts as a short list, the largest balances first; See all opens Accounts (owner 2026-12-08: no strip of cards). */
export function AccountList({ data, framed = true, limit = 5, byUse = false }: { data: DashboardData; framed?: boolean; limit?: number; /** The most used first (the most entries), not the largest balance: on a phone (audit 014 R1, owner 2026-12-18). */ byUse?: boolean }) {
  const accounts = byUse ? [...data.active].sort((a, b) => b.rowCount - a.rowCount || (b.balanceIdr ?? 0) - (a.balanceIdr ?? 0)) : data.active;
  return (
    <ul className={`flex flex-col divide-y ${framed ? "rounded-xl border bg-card shadow-card" : ""}`}>
      {accounts.slice(0, limit).map((account) => (
        <AccountRow key={account.appId} account={account} data={data} />
      ))}
    </ul>
  );
}

/**
 * Each row's bar is its share of the money in accounts (the positive balances); the list has no "Other" row
 * (owner 2026-12-08, audit 011). An account at or below zero has no bar: a share of a negative Wealth read 0%
 * on every row (redesign stage 4).
 */
function AccountRow({ account, data }: { account: AccountWithBalance; data: DashboardData }) {
  const share = moneyShare(account.balanceIdr, data.active);
  const percent = share === null ? "" : new Intl.NumberFormat(intlLocales[data.locale], { style: "percent", maximumFractionDigits: 1 }).format(share);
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
        {share !== null && (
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
        )}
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
    <ul className={`flex flex-col divide-y ${framed ? "rounded-xl border bg-card shadow-card" : ""}`}>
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

export function Spending({ data, limit }: { data: DashboardData; limit?: number }) {
  const t = data.messages.dashboard.spending;
  if (data.spending.rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <SpendingMap
      rows={limit ? data.spending.rows.slice(0, limit) : data.spending.rows}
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

export function Attention({ data, limit }: { data: DashboardData; limit?: number }) {
  return (
    <AttentionList
      items={data.attention}
      limit={limit}
      format={data.format}
      locale={intlLocales[data.locale]}
      text={data.messages.dashboard.attention}
      payButton={(bill) => <PayButton bill={bill} label={data.messages.dashboard.attention.pay} />}
      doneButton={doneButton(data.messages.dashboard.attention.done, data.messages.errors.STORAGE)}
      title={itemTitle(data.locale)}
    />
  );
}
