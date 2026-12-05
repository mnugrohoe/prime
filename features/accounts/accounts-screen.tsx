import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ChevronRightIcon, WalletIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/money";
import { toIsoDay, todayIn } from "@/lib/dates";
import { localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { TransactionsBoard } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { AddAccountButton, EditAccountButton } from "./account-buttons";
import type { AccountsText } from "./account-form";
import { getAccountWithBalance, listAccountsWithBalances } from "./account.queries";
import { accountTypes, type AccountWithBalance } from "./account.rules";
import { EmptyState } from "@/components/states";
import { AccountCard } from "@/components/account-card";
import { AccountsView } from "./accounts-view";

// Accounts (R1.4, docs/02-DESIGN.md §3.8): every account with its balance summed from its rows, and
// one account's page with its transactions. Reconcile arrives with R1.8.

export async function generateMetadata(): Promise<Metadata> {
  const { accounts } = await getMessages();
  return { title: accounts.title };
}

function accountsText(messages: Messages): AccountsText {
  return {
    t: messages.accounts,
    common: messages.common,
    types: messages.accountTypes,
    people: messages.people,
    errors: messages.errors,
  };
}

async function context() {
  const [user, messages, locale] = await Promise.all([requireSession(), getMessages(), getLocale()]);
  const settings = await findUserSettings(user.id);
  return {
    debug: user.debugMode,
    messages,
    locale,
    format: (settings?.numberFormat ?? "id") as NumberFormat,
    today: toIsoDay(todayIn(user.timezone)),
  };
}

/** Card limit left or savings still to go, as a short line. */
function remainingLine(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): string | null {
  if (account.remaining === null) return null;
  const amount = formatMoney(account.remaining, account.currency, format);
  if (account.type === "CREDIT_CARD") return t.limitLeft.replace("{amount}", amount);
  return account.remaining <= 0 ? t.targetReached : t.targetLeft.replace("{amount}", amount);
}

export async function AccountsScreen() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const { messages, locale, format, today } = await context();
  const accounts = await listAccountsWithBalances();
  const t = messages.accounts;
  const active = accounts.filter((a) => a.active);
  const inactive = accounts.filter((a) => !a.active);
  const total = active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.description}</p>
        </div>
        <AddAccountButton today={today} format={format} text={accountsText(messages)} />
      </header>

      {accounts.length === 0 ? (
        <EmptyState icon={<WalletIcon />} caption={t.empty} />
      ) : (
        <>
          <section aria-labelledby="accounts-total" className="flex flex-col gap-1">
            <h2 id="accounts-total" className="text-sm text-muted-foreground">
              {t.total}
            </h2>
            <Money amount={total} currency="IDR" format={format} className="font-heading text-[28px] font-semibold md:text-[32px]" />
            <p className="text-xs text-muted-foreground">{t.totalHint}</p>
          </section>

          <AccountsView
            text={t.view}
            cards={<ByType accounts={active} messages={messages} render={(ofType) => <AccountCards accounts={ofType} locale={locale} format={format} messages={messages} />} />}
            list={<ByType accounts={active} messages={messages} render={(ofType) => <AccountRows accounts={ofType} locale={locale} format={format} messages={messages} />} />}
          />

          {inactive.length > 0 && (
            <section aria-labelledby="accounts-inactive" className="flex flex-col gap-2">
              <h2 id="accounts-inactive" className="text-sm font-medium text-muted-foreground">
                {messages.common.inactive}
              </h2>
              <AccountRows accounts={inactive} locale={locale} format={format} messages={messages} />
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** One section per account type, in the fixed type order. */
function ByType({
  accounts,
  messages,
  render,
}: {
  accounts: AccountWithBalance[];
  messages: Messages;
  render: (ofType: AccountWithBalance[]) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      {accountTypes.map((type) => {
        const ofType = accounts.filter((a) => a.type === type);
        if (ofType.length === 0) return null;
        return (
          <section key={type} aria-labelledby={`accounts-${type}`} className="flex flex-col gap-2">
            <h2 id={`accounts-${type}`} className="text-sm font-medium">
              {messages.accountTypes[type]}
            </h2>
            {render(ofType)}
          </section>
        );
      })}
    </div>
  );
}

/** The card view: each account as a payment card in its brand's color (DESIGN.md §9). */
function AccountCards({
  accounts,
  locale,
  format,
  messages,
}: {
  accounts: AccountWithBalance[];
  locale: Parameters<typeof localizePath>[0];
  format: NumberFormat;
  messages: Messages;
}) {
  const t = messages.accounts;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account) => (
        <li key={account.appId}>
          <Link
            href={localizePath(locale, `/accounts/${account.appId}`)}
            className="block rounded-2xl outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <AccountCard
              account={account}
              format={format}
              label={t.balance}
              typeLabel={messages.accountTypes[account.type]}
              detail={[account.person ? messages.people[account.person] : null, remainingLine(account, t, format)].filter(Boolean).join(" · ") || null}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AccountRows({
  accounts,
  locale,
  format,
  messages,
}: {
  accounts: AccountWithBalance[];
  locale: Parameters<typeof localizePath>[0];
  format: NumberFormat;
  messages: Messages;
}) {
  const t = messages.accounts;
  return (
    <ul className="flex flex-col divide-y rounded-xl border">
      {accounts.map((account) => {
        const remaining = remainingLine(account, t, format);
        return (
          <li key={account.appId}>
            <Link
              href={localizePath(locale, `/accounts/${account.appId}`)}
              className="flex min-h-11 items-center justify-between gap-4 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={`truncate text-sm font-medium ${account.active ? "" : "text-muted-foreground"}`}>{account.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {[account.person ? messages.people[account.person] : null, remaining].filter(Boolean).join(" · ") ||
                    t.entries.replace("{count}", String(account.rowCount))}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="flex flex-col items-end gap-0.5">
                  <Money amount={account.balance} currency={account.currency} format={format} className="text-sm" />
                  {account.currency !== "IDR" && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {account.balanceIdr === null
                        ? t.noRate.replace("{currency}", account.currency)
                        : formatMoney(account.balanceIdr, "IDR", format)}
                    </span>
                  )}
                </span>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type DetailParams = Promise<{ id: string }>;

export async function generateDetailMetadata({ params }: { params: DetailParams }): Promise<Metadata> {
  await requireSession();
  const [{ accounts: t }, account] = await Promise.all([getMessages(), getAccountWithBalance((await params).id)]);
  return { title: account ? `${account.name} · ${t.title}` : t.title };
}

export async function AccountDetailScreen({ params }: { params: DetailParams }) {
  const { id } = await params;
  const { messages, locale, format, today, debug } = await context();
  const account = await getAccountWithBalance(id);
  if (!account) notFound();
  const t = messages.accounts;
  const remaining = remainingLine(account, t, format);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <Link
        href={localizePath(locale, "/accounts")}
        className="flex items-center gap-1.5 self-start rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeftIcon className="size-4" /> {t.back}
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-xl font-semibold">{account.name}</h1>
            <Badge variant="outline">{messages.accountTypes[account.type]}</Badge>
            {account.person && <Badge variant="secondary">{messages.people[account.person]}</Badge>}
            {!account.active && <Badge variant="secondary">{messages.common.inactive}</Badge>}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-muted-foreground">{t.balance}</span>
            <Money amount={account.balance} currency={account.currency} format={format} className="font-heading text-[28px] font-semibold md:text-[32px]" />
            {account.currency !== "IDR" && account.balanceIdr !== null && (
              <span className="text-sm text-muted-foreground tabular-nums">{formatMoney(account.balanceIdr, "IDR", format)}</span>
            )}
            {remaining && <span className="text-sm text-muted-foreground tabular-nums">{remaining}</span>}
            {debug && <code className="text-xs break-all text-muted-foreground">app_id {account.appId}</code>}
          </div>
        </div>
        <EditAccountButton account={account} hasRows={account.rowCount > 0} today={today} format={format} text={accountsText(messages)} />
      </header>

      <section aria-labelledby="account-transactions" className="flex flex-col gap-3">
        <h2 id="account-transactions" className="text-sm font-medium">
          {t.transactions}
        </h2>
        <TransactionsBoard filter={{ month: "", accountAppId: account.appId }} lockedAccountAppId={account.appId} />
      </section>
    </div>
  );
}
