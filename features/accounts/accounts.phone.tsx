import { SenText } from "@/components/money";
import { BackLink } from "@/components/back-link";
import { TitleWithTip } from "@/components/info-tip";
import { WalletIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountCard } from "@/components/account-card";
import { EmptyState } from "@/components/states";
import { localizePath } from "@/lib/i18n/config";
import { TransactionsBoard } from "@/features/transactions";
import { AddAccountButton, EditAccountButton, ReconcileButton } from "./account-buttons";
import { cardLines } from "./account-card-lines";
import { accountsText, remainingLine } from "./accounts-parts";
import { AccountsBody } from "./accounts-body";
import { BalancePanel, MonthPanel, SharesPanel, WealthPanel } from "./account-panels";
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
          {/* the one number first, with its parts, then the accounts to find one (audit 013 A1), then the
              history and where the money is (redesign stage 4) */}
          <WealthPanel data={data} part="now" />
          <AccountsBody data={data} />
          <WealthPanel data={data} part="history" />
          <SharesPanel data={data} phone />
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
        <BackLink href={localizePath(locale, "/accounts")} label={t.back} />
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
          {remaining && (
            <span>
              <SenText format={format}>{remaining}</SenText>
            </span>
          )}
          {debug && <code className="text-xs break-all">app_id {account.appId}</code>}
        </div>
      )}
      {/* the entries first, the charts a tab away: under a list that loads as it scrolls they were never
          reached (audit 013 A2) */}
      <Tabs defaultValue="entries" className="gap-4">
        <TabsList>
          <TabsTrigger value="entries">{t.entriesTab}</TabsTrigger>
          <TabsTrigger value="summary">{t.summary}</TabsTrigger>
        </TabsList>
        <TabsContent value="entries">
          <TransactionsBoard filter={{ accountAppId: account.appId }} lockedAccountAppId={account.appId} />
        </TabsContent>
        <TabsContent value="summary" className="flex flex-col gap-5">
          <BalancePanel data={data} />
          <MonthPanel data={data} phone />
        </TabsContent>
      </Tabs>
    </div>
  );
}
