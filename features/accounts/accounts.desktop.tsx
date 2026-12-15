import { TitleWithTip } from "@/components/info-tip";
import { WalletIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TopBarTitle } from "@/components/top-bar";
import { Money, SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { formatMoney } from "@/lib/money";
import { TransactionsBoard } from "@/features/transactions";
import { localizePath } from "@/lib/i18n/config";
import { AddAccountButton, EditAccountButton, ReconcileButton } from "./account-buttons";
import { accountsText, remainingLine } from "./accounts-parts";
import { AccountsBody } from "./accounts-body";
import { BalancePanel, FlowPanel, MonthPanel, SharesPanel, WealthPanel } from "./account-panels";
import type { AccountData, AccountsData } from "./accounts.data";

// Accounts on a computer (DESIGN.md §5): the title with Add beside it, wealth over time beside the
// total and where the money is, then the accounts in a table (or as cards). An account's page has its
// balance in the header, then its balance over time, this month and money in and out by month.

export function AccountsDesktop({ data }: { data: AccountsData }) {
  const { messages, format, today } = data;
  const t = messages.accounts;
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 px-6 pt-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <AddAccountButton today={today} format={format} text={accountsText(messages)} />
      </header>
      {data.accounts.length === 0 ? (
        <EmptyState icon={<WalletIcon />} caption={t.empty} />
      ) : (
        <>
          {/* wealth over time beside where the money is now (2:1, DESIGN.md §0); stacked below lg */}
          <div className="grid grid-cols-12 gap-4">
            <WealthPanel data={data} className="col-span-12 lg:col-span-8" />
            <SharesPanel data={data} className="col-span-12 lg:col-span-4" />
          </div>
          <AccountsBody data={data} table />
        </>
      )}
    </div>
  );
}

export function AccountDetailDesktop({ data }: { data: AccountData }) {
  const { messages, locale, format, today, debug, account } = data;
  const t = messages.accounts;
  const remaining = remainingLine(account, t, format);
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 px-6 pt-4 pb-8">
      {/* the top bar shows Accounts › this account and links back */}
      <TopBarTitle title={account.name} />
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
            <Money amount={account.balance} currency={account.currency} format={format} className="font-heading text-[32px] font-semibold" />
            {account.currency !== "IDR" && account.balanceIdr !== null && (
              <span className="text-sm text-muted-foreground tabular-nums">
                <SenText format={format}>{formatMoney(account.balanceIdr, "IDR", format)}</SenText>
              </span>
            )}
            {remaining && <span className="text-sm text-muted-foreground tabular-nums">
                <SenText format={format}>{remaining}</SenText>
              </span>
            }
            {debug && <code className="text-xs break-all text-muted-foreground">app_id {account.appId}</code>}
          </div>
        </div>
        <div className="flex gap-2">
          <ReconcileButton href={localizePath(locale, `/accounts/${account.appId}/reconcile`)} label={t.reconcile.button} />
          <EditAccountButton account={account} hasRows={account.rowCount > 0} today={today} format={format} text={accountsText(messages)} />
        </div>
      </header>
      <div className="grid grid-cols-12 gap-4">
        {/* the month table takes five columns: four amounts with sen do not fit in four (owner 2026-12-10) */}
        <BalancePanel data={data} className="col-span-12 lg:col-span-7" />
        <MonthPanel data={data} className="col-span-12 lg:col-span-5" />
        <FlowPanel data={data} className="col-span-12" />
      </div>
      <section aria-labelledby="account-transactions" className="flex flex-col gap-3">
        <h2 id="account-transactions" className="font-heading text-base font-semibold">
          {t.transactions}
        </h2>
        <TransactionsBoard filter={{ accountAppId: account.appId }} lockedAccountAppId={account.appId} />
      </section>
    </div>
  );
}
