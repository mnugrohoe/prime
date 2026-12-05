import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Money } from "@/components/money";
import { AccountCard } from "@/components/account-card";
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
// context, the card and list views and the lines under a balance. Server components only.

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

/** Card limit left or savings still to go, as a short line. */
export function remainingLine(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): string | null {
  if (account.remaining === null) return null;
  const amount = formatMoney(account.remaining, account.currency, format);
  if (account.type === "CREDIT_CARD") return t.limitLeft.replace("{amount}", amount);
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
                {formatMoney(ofType.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0), "IDR", format)}
              </p>
            </div>
            {render(ofType)}
          </section>
        );
      })}
    </div>
  );
}

/** The card view: each account as a payment card in its brand's color (DESIGN.md §9). */
export function AccountCards({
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
              {...cardLines(account, messages, format, remainingLine(account, t, format))}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AccountRows({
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
