import { TitleWithTip } from "@/components/info-tip";
import Link from "next/link";
import { ArrowLeftIcon, WalletIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AccountCard } from "@/components/account-card";
import { EmptyState } from "@/components/states";
import { localizePath } from "@/lib/i18n/config";
import { TransactionsBoard } from "@/features/transactions";
import { AddAccountButton, EditAccountButton, ReconcileButton } from "./account-buttons";
import { cardLines } from "./account-card-lines";
import { accountsText, remainingLine } from "./accounts-parts";
import { AccountsBody } from "./accounts-body";
import { BalancePanel, FlowPanel, MonthPanel, SharesPanel, WealthPanel } from "./account-panels";
import type { AccountData, AccountsData } from "./accounts.data";

// Accounts on a phone or tablet (DESIGN.md §5): the total in a panel like Home's, the cards in one
// column; an account's page opens with its card, so the bank's color carries over from the list.

export function AccountsPhone({ data }: { data: AccountsData }) {
  const { messages, format, today } = data;
  const t = messages.accounts;
  return (
    <div data-ux="phone" className="flex flex-col gap-6 p-4">
      <header className="flex items-center justify-between gap-3">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <AddAccountButton today={today} format={format} text={accountsText(messages)} />
      </header>
      {data.accounts.length === 0 ? (
        <EmptyState icon={<WalletIcon />} caption={t.empty} />
      ) : (
        <>
          <WealthPanel data={data} />
          <SharesPanel data={data} phone />
          <AccountsBody data={data} />
        </>
      )}
    </div>
  );
}

export function AccountDetailPhone({ data }: { data: AccountData }) {
  const { messages, locale, format, today, debug, account } = data;
  const t = messages.accounts;
  const remaining = remainingLine(account, t, format);
  return (
    <div data-ux="phone" className="flex flex-col gap-5 p-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={localizePath(locale, "/accounts")}
          className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeftIcon className="size-4" /> {t.back}
        </Link>
        <div className="flex gap-2">
          <ReconcileButton href={localizePath(locale, `/accounts/${account.appId}/reconcile`)} label={t.reconcile.button} />
          <EditAccountButton account={account} hasRows={account.rowCount > 0} today={today} format={format} text={accountsText(messages)} />
        </div>
      </div>
      {/* the card shows the name; the heading is for screen readers and the outline */}
      <h1 className="sr-only">{account.name}</h1>
      <AccountCard
        className="max-w-96"
        account={account}
        format={format}
        label={t.balance}
        typeLabel={messages.accountTypes[account.type]}
        {...cardLines(account, messages, format, null)}
      />
      {(remaining || !account.active || debug) && (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground tabular-nums">
          {!account.active && (
            <Badge variant="secondary" className="self-start">
              {messages.common.inactive}
            </Badge>
          )}
          {remaining && <span>{remaining}</span>}
          {debug && <code className="text-xs break-all">app_id {account.appId}</code>}
        </div>
      )}
      <BalancePanel data={data} />
      <MonthPanel data={data} />
      <FlowPanel data={data} />
      <section aria-labelledby="account-transactions" className="flex flex-col gap-3">
        <h2 id="account-transactions" className="font-heading text-base font-semibold">
          {t.transactions}
        </h2>
        <TransactionsBoard filter={{ accountAppId: account.appId }} lockedAccountAppId={account.appId} />
      </section>
    </div>
  );
}
