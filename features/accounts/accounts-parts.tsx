import { Fragment } from "react";
import Link from "next/link";
import { Money, SenText } from "@/components/money";
import { AccountCard } from "@/components/account-card";
import { AccountCardMenu, AccountRowMenu } from "./account-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toIsoDay, todayIn } from "@/lib/dates";
import { localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import type { AccountsText } from "./account-form";
import { accountTypes, type AccountWithBalance } from "./account.rules";
import { cardLines } from "./account-card-lines";

// What the accounts pages share between the phone and the desktop layout (DESIGN.md §5): the request
// context, the card, table (computer) and list (phone) views and the lines under a balance. Server
// components only.

export function accountsText(messages: Messages): AccountsText {
  return {
    t: messages.accounts,
    common: messages.common,
    types: messages.accountTypes,
    people: messages.people,
    errors: messages.errors,
  };
}

export async function loadAccountsContext() {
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

/** Card limit left or savings still to go, and what is dated after today, as a short line. */
export function remainingLine(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): string | null {
  const left = limitLine(account, t, format);
  if (!account.scheduled) return left;
  const sign = account.scheduled > 0 ? "+" : "-";
  const later = t.scheduledLater.replace("{amount}", sign + formatMoney(Math.abs(account.scheduled), account.currency, format));
  return left ? `${left} · ${later}` : later;
}

function limitLine(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): string | null {
  if (account.remaining === null) return null;
  const amount = formatMoney(account.remaining, account.currency, format);
  if (account.type === "CREDIT_CARD") {
    const left = t.limitLeft.replace("{amount}", amount);
    if (account.installments <= 0) return left;
    return `${left} · ${t.installmentsOpen.replace("{amount}", formatMoney(account.installments, account.currency, format))}`;
  }
  return account.remaining <= 0 ? t.targetReached : t.targetLeft.replace("{amount}", amount);
}

/** One section per account type, in the fixed type order. */
export function ByType({
  accounts,
  messages,
  format,
  render,
}: {
  accounts: AccountWithBalance[];
  messages: Messages;
  format: NumberFormat;
  render: (ofType: AccountWithBalance[]) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      {accountTypes.map((type) => {
        const ofType = accounts.filter((a) => a.type === type);
        if (ofType.length === 0) return null;
        return (
          <section key={type} aria-labelledby={`accounts-${type}`} className="flex flex-col gap-2">
            {/* the type's subtotal in IDR, as the owner's sheet shows above its cards */}
            <div className="flex items-baseline justify-between gap-4">
              <h2 id={`accounts-${type}`} className="text-sm font-medium">
                {messages.accountTypes[type]}
              </h2>
              <p className="text-sm text-muted-foreground tabular-nums">
                <span className="sr-only">{messages.accounts.typeTotal.replace("{type}", messages.accountTypes[type])} </span>
                <SenText format={format}>{formatMoney(ofType.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0), "IDR", format)}</SenText>
              </p>
            </div>
            {render(ofType)}
          </section>
        );
      })}
    </div>
  );
}

/** What an account's quick-action menu needs (account-menu.tsx). */
function menuProps(account: AccountWithBalance, locale: Parameters<typeof localizePath>[0], today: string, format: NumberFormat, messages: Messages) {
  return {
    account,
    hasRows: account.rowCount > 0,
    today,
    format,
    text: accountsText(messages),
    reconcileHref: localizePath(locale, `/accounts/${account.appId}/reconcile`),
    reconcileLabel: messages.accounts.reconcile.button,
    menuLabel: messages.accounts.table.menu,
  };
}

/** The card view: each account as a payment card in its brand's color (DESIGN.md §9). */
export function AccountCards({
  accounts,
  today,
  locale,
  format,
  messages,
}: {
  accounts: AccountWithBalance[];
  today: string;
  locale: Parameters<typeof localizePath>[0];
  format: NumberFormat;
  messages: Messages;
}) {
  const t = messages.accounts;
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account) => (
        <li key={account.appId}>
          {/* a right click or a long press opens Edit account and Reconcile (owner 2026-12-08) */}
          <AccountCardMenu {...menuProps(account, locale, today, format, messages)}>
            <Link
              href={localizePath(locale, `/accounts/${account.appId}`)}
              className="block rounded-2xl outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <AccountCard
                account={account}
                format={format}
                label={t.balance}
                typeLabel={messages.accountTypes[account.type]}
                {...cardLines(account, messages, format, remainingLine(account, t, format))}
              />
            </Link>
          </AccountCardMenu>
        </li>
      ))}
    </ul>
  );
}

/**
 * The table view on a computer (owner, 2026-12-08: the list was hard to read): one row per account under
 * its type's header row with the type's total, columns lined up so balances compare at a glance. The
 * whole row opens the account (the name's link covers it).
 */
export function AccountTable({
  accounts,
  today,
  locale,
  format,
  messages,
  byType = true,
}: {
  accounts: AccountWithBalance[];
  today: string;
  locale: Parameters<typeof localizePath>[0];
  format: NumberFormat;
  messages: Messages;
  /** Header rows per type; off for a short list such as the inactive accounts. */
  byType?: boolean;
}) {
  const t = messages.accounts;
  const groups = byType
    ? accountTypes.map((type) => ({ type, rows: accounts.filter((a) => a.type === type) })).filter((g) => g.rows.length > 0)
    : [{ type: null, rows: accounts }];
  return (
    <div className="overflow-hidden rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.name}</TableHead>
            <TableHead>{t.person}</TableHead>
            <TableHead className="text-right">{t.balance}</TableHead>
            <TableHead>{t.table.left}</TableHead>
            <TableHead className="text-right">{t.table.entries}</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">{t.table.actions}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map(({ type, rows }) => (
            <Fragment key={type ?? "all"}>
              {type && (
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead colSpan={2} scope="colgroup" className="h-8 text-xs font-medium text-muted-foreground">
                    {messages.accountTypes[type]}
                  </TableHead>
                  <TableHead className="h-8 text-right text-xs font-medium text-muted-foreground tabular-nums">
                    <span className="sr-only">{t.typeTotal.replace("{type}", messages.accountTypes[type])} </span>
                    <SenText format={format}>{formatMoney(rows.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0), "IDR", format)}</SenText>
                  </TableHead>
                  <TableHead colSpan={3} className="h-8" />
                </TableRow>
              )}
              {rows.map((account) => (
                <TableRow key={account.appId} className="relative cursor-pointer has-[a:focus-visible]:bg-accent">
                  <TableCell className="font-medium">
                    <Link
                      href={localizePath(locale, `/accounts/${account.appId}`)}
                      className={`outline-none after:absolute after:inset-0 ${account.active ? "" : "text-muted-foreground"}`}
                    >
                      {account.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{account.person ? messages.people[account.person] : "—"}</TableCell>
                  <TableCell className="text-right">
                    <Money amount={account.balance} currency={account.currency} format={format} />
                    {/* another currency shows its IDR value under it, as the type total counts it */}
                    {account.currency !== "IDR" && (
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        <SenText format={format}>
                          {account.balanceIdr === null ? t.noRate.replace("{currency}", account.currency) : formatMoney(account.balanceIdr, "IDR", format)}
                        </SenText>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    <SenText format={format}>{remainingLine(account, t, format) ?? "—"}</SenText>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">{account.rowCount}</TableCell>
                  <TableCell className="py-0 text-right">
                    <AccountRowMenu {...menuProps(account, locale, today, format, messages)} />
                  </TableCell>
                </TableRow>
              ))}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function AccountRows({
  accounts,
  today,
  locale,
  format,
  messages,
}: {
  accounts: AccountWithBalance[];
  today: string;
  locale: Parameters<typeof localizePath>[0];
  format: NumberFormat;
  messages: Messages;
}) {
  const t = messages.accounts;
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
      {accounts.map((account) => {
        const remaining = remainingLine(account, t, format);
        return (
          <li key={account.appId} className="flex items-center pr-1">
            <Link
              href={localizePath(locale, `/accounts/${account.appId}`)}
              className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-4 px-3 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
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
                      <SenText format={format}>
                        {account.balanceIdr === null ? t.noRate.replace("{currency}", account.currency) : formatMoney(account.balanceIdr, "IDR", format)}
                      </SenText>
                    </span>
                  )}
                </span>
              </span>
            </Link>
            <AccountRowMenu {...menuProps(account, locale, today, format, messages)} />
          </li>
        );
      })}
    </ul>
  );
}
