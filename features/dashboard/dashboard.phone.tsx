import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import { Greeting, NotificationBell, Shortcuts, SyncNotice } from "./dashboard-parts";
import { AccountList, AccountsHeader, Attention, AttentionHeader, RecentHeader, RecentList, Spending, SpendingHeader } from "./dashboard-lists";
import { NetPanel, StatTiles } from "./dashboard-stats";
import { Tile } from "./dashboard-tile";
import { QuickChat } from "./quick-chat";

// Home on a phone or tablet (DESIGN.md §5, docs/02-DESIGN.md UX-R1), in three zones (audit 014 R1, owner
// 2026-12-18): NOW, the four key tiles (Bills and Budget, then Wealth and Card debt in short amounts, two by two)
// and Needs attention, which holds everything unfinished: bills, card payments, services, dates and to-dos, three
// shown; DO, the shortcuts with the line to the assistant in the same card; LOOK, the month's net, the three most
// used accounts, spending (five rows) and the latest entries last. The overview, activity and to-do cards are the
// computer's only: their urgent parts are in Needs attention, the rest is one tap away in Menu. Every section is a
// card with its title inside, the computer's cards stacked. The cash flow chart is the computer's only too: its
// chart library is the heaviest part of a page, and Accounts has the same chart per account.

export function DashboardPhone({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="phone" className="flex flex-col gap-4 p-4">
      <div className="flex items-end justify-between gap-3">
        <Greeting data={data} />
        <NotificationBell data={data} />
      </div>
      <SyncNotice data={data} />
      <div className="grid grid-cols-2 gap-3">
        <StatTiles data={data} actionsFirst short />
      </div>
      <Tile labelledBy="dash-attention" header={<AttentionHeader data={data} />} bodyClassName="p-3">
        <Attention data={data} limit={3} />
      </Tile>
      <Shortcuts data={data}>
        <QuickChat bare locale={data.locale} text={{ title: data.messages.chat.title, placeholder: data.messages.chat.placeholder, send: data.messages.chat.send, failed: data.messages.errors.STORAGE, ask: data.messages.chat.quickAsk }} />
      </Shortcuts>
      <NetPanel data={data} />
      <Tile labelledBy="dash-accounts" header={<AccountsHeader data={data} />} bodyClassName="p-0">
        {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountList data={data} framed={false} limit={3} byUse />}
      </Tile>
      <Tile labelledBy="dash-spending" header={<SpendingHeader data={data} />}>
        <Spending data={data} limit={5} />
      </Tile>
      <Tile labelledBy="dash-recent" header={<RecentHeader data={data} />} bodyClassName="p-0">
        {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} framed={false} />}
      </Tile>
    </div>
  );
}
