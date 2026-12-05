import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRightIcon, ChevronRightIcon, ReceiptTextIcon, TagsIcon, UserRoundIcon, WalletIcon } from "lucide-react";
import { Money } from "@/components/money";
import { AccountCard as BrandCard } from "@/components/account-card";
import { EmptyState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { monthRange, toIsoDay, todayIn } from "@/lib/dates";
import { signOf } from "@/lib/domain";
import { localizePath, type Locale } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { getColorByString } from "@/lib/utils/color";
import { requireSession } from "@/features/auth";
import { listAccountsWithBalances, type AccountWithBalance } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { allTransactionRows, dayLabel, listTransactions, toneOf, type Transaction } from "@/features/transactions";
import { findUserSettings } from "@/features/users";

// Dashboard v1 (R1.9, docs/02-DESIGN.md §3.5), laid out like a banking app's home (owner, 2026-12-05):
// this month's net as the one large number (DESIGN.md §2), shortcuts, the accounts as cards that
// scroll sideways on a phone, and the latest entries. Everything is read from the same cached rows.

export async function generateMetadata(): Promise<Metadata> {
  const { dashboard } = await getMessages();
  return { title: dashboard.title };
}

const RECENT = 6;

export async function DashboardScreen() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [accounts, categories, rows, rates, recent] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    allTransactionRows(),
    getRates(),
    listTransactions({}, null, RECENT * 3),
  ]);
  const t = messages.dashboard;
  const format = (settings?.numberFormat ?? "id") as NumberFormat;
  const today = todayIn(user.timezone);

  // this month's income and expense in IDR; transfers and office rows are not spending (Q59)
  const category = new Map(categories.map((c) => [c.appId, c]));
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const { start, end } = monthRange(today);
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.date < start || row.date >= end) continue;
    const type = category.get(row.category_app_id)?.type;
    if (type !== "INCOME" && type !== "EXPENSE") continue;
    const currency = currencyOf.get(row.account_app_id) ?? "IDR";
    const idr = row.amount * (currency === "IDR" ? 1 : (rates[currency] ?? 0));
    if (type === "INCOME") income += idr;
    else expense += idr;
  }
  const net = income - expense;
  const month = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { month: "long", timeZone: "UTC" }).format(today);

  const active = accounts.filter((a) => a.active).sort((a, b) => (b.balanceIdr ?? 0) - (a.balanceIdr ?? 0));
  const total = active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0);
  const href = (path: string) => localizePath(locale, path);
  const firstName = user.name.split(" ")[0];
  // a transfer or split shows once, as its first leg, as in the list
  const seen = new Set<string>();
  const latest = recent.rows
    .filter((entry) => {
      if (!entry.groupId) return true;
      if (seen.has(entry.groupId)) return false;
      seen.add(entry.groupId);
      return true;
    })
    .slice(0, RECENT);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <header className="flex flex-col gap-0.5">
        <p className="text-sm text-muted-foreground">{t.greeting.replace("{name}", firstName)}</p>
        <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
      </header>

      {/* the one bold element: this month's net (DESIGN.md §2) */}
      <section aria-labelledby="dash-net" className="flex flex-col gap-4 rounded-2xl bg-secondary p-5 text-secondary-foreground">
        <div className="flex flex-col gap-1">
          <h2 id="dash-net" className="text-sm">
            {t.netOf.replace("{month}", month)}
          </h2>
          <Money
            amount={net}
            currency="IDR"
            format={format}
            signed
            className="font-heading text-[28px] leading-tight font-semibold md:text-[32px]"
          />
          {income === 0 && expense === 0 && <p className="text-xs text-muted-foreground">{t.monthEmpty}</p>}
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-foreground/10 pt-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{t.income}</dt>
            <dd>
              <Money amount={income} currency="IDR" format={format} tone="income" signed className="text-sm font-medium" />
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{t.expense}</dt>
            <dd>
              <Money amount={-expense} currency="IDR" format={format} tone="expense" className="text-sm font-medium" />
            </dd>
          </div>
        </dl>
      </section>

      <nav aria-label={t.shortcuts}>
        <ul className="grid grid-cols-4 gap-2">
          {[
            { key: "transactions", url: "/transactions", icon: <ArrowLeftRightIcon />, label: messages.nav.items.transactions },
            { key: "accounts", url: "/accounts", icon: <WalletIcon />, label: messages.nav.items.accounts },
            { key: "categories", url: "/settings/categories", icon: <TagsIcon />, label: messages.nav.items.categories },
            { key: "profile", url: "/settings/profile", icon: <UserRoundIcon />, label: messages.nav.items.profile },
          ].map((item) => (
            <li key={item.key}>
              <Link
                href={href(item.url)}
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

      <div className="grid gap-6 lg:grid-cols-5">
        <section aria-labelledby="dash-accounts" className="flex min-w-0 flex-col gap-3 lg:col-span-2">
          <SectionHeader id="dash-accounts" title={t.accounts} href={href("/accounts")} more={t.seeAll}>
            <Money amount={total} currency="IDR" format={format} className="text-xs text-muted-foreground" />
          </SectionHeader>
          {active.length === 0 ? (
            <EmptyState icon={<WalletIcon />} caption={t.noAccounts} />
          ) : (
            <>
              {/* phone and tablet: the accounts as payment cards in a sideways strip (DESIGN.md §9) */}
              <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:hidden">
                {active.map((account) => (
                  <li key={account.appId} className="w-[min(18rem,80vw)] shrink-0 snap-start">
                    <Link
                      href={href(`/accounts/${account.appId}`)}
                      className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <BrandCard
                        account={account}
                        format={format}
                        label={messages.accounts.balance}
                        typeLabel={messages.accountTypes[account.type]}
                        detail={account.person ? messages.people[account.person] : null}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              {/* desktop: a plain list beside the latest entries */}
              <ul className="hidden flex-col divide-y rounded-xl border bg-card lg:flex">
                {active.map((account) => (
                  <AccountRow key={account.appId} account={account} format={format} href={href(`/accounts/${account.appId}`)} messages={messages} />
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="dash-recent" className="flex min-w-0 flex-col gap-3 lg:col-span-3">
          <SectionHeader id="dash-recent" title={t.recent} href={href("/transactions")} more={t.seeAll} />
          {latest.length === 0 ? (
            <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} />
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border bg-card">
              {latest.map((entry) => (
                <RecentRow
                  key={entry.appId}
                  entry={entry}
                  categoryName={category.get(entry.categoryAppId)?.name ?? "?"}
                  type={category.get(entry.categoryAppId)?.type}
                  currency={currencyOf.get(entry.accountAppId) ?? "IDR"}
                  accountName={accounts.find((a) => a.appId === entry.accountAppId)?.name ?? ""}
                  today={toIsoDay(today)}
                  format={format}
                  messages={messages}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function SectionHeader({
  id,
  title,
  href,
  more,
  children,
}: {
  id: string;
  title: string;
  href: string;
  more: string;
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
      <Link
        href={href}
        className="-my-2 flex min-h-11 items-center gap-0.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {more}
        <ChevronRightIcon className="size-4" />
      </Link>
    </div>
  );
}

function AccountRow({
  account,
  format,
  href,
  messages,
}: {
  account: AccountWithBalance;
  format: NumberFormat;
  href: string;
  messages: Messages;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-11 items-center justify-between gap-4 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{account.name}</span>
          <span className="truncate text-xs text-muted-foreground">{messages.accountTypes[account.type]}</span>
        </span>
        <Money amount={account.balance} currency={account.currency} format={format} className="text-sm" />
      </Link>
    </li>
  );
}

function RecentRow({
  entry,
  categoryName,
  type,
  currency,
  accountName,
  today,
  format,
  messages,
  locale,
}: {
  entry: Transaction;
  categoryName: string;
  type: Parameters<typeof toneOf>[0];
  currency: AccountWithBalance["currency"];
  accountName: string;
  today: string;
  format: NumberFormat;
  messages: Messages;
  locale: Locale;
}) {
  const person = messages.people[entry.person];
  const signed = type ? signOf(type) * entry.amount : -entry.amount;
  const second = [dayLabel(entry.date, today, messages.transactions), entry.description || accountName].filter(Boolean).join(" · ");
  return (
    <li>
      <Link
        href={localizePath(locale, "/transactions")}
        className="flex min-h-14 items-center gap-3 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
      >
        <Avatar size="sm" aria-hidden>
          <AvatarFallback style={getColorByString(person).style}>{person.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{categoryName}</span>
          <span className="truncate text-xs text-muted-foreground">{second}</span>
        </span>
        <Money amount={signed} currency={currency} format={format} tone={toneOf(type)} signed className="text-sm" />
      </Link>
    </li>
  );
}
