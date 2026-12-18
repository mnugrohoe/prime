import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import { Greeting, NotificationBell, Shortcuts, SyncNotice } from "./dashboard-parts";
import { AccountList, AccountsHeader, Attention, AttentionHeader, RecentHeader, RecentList, Spending, SpendingHeader } from "./dashboard-lists";
import { NetPanel, StatTiles } from "./dashboard-stats";
import { Tile } from "./dashboard-tile";
import { QuickChat } from "./quick-chat";
import { ActivityTile, OverviewTile, TodosTile } from "./dashboard-overview";

// Home on a phone or tablet (DESIGN.md §5), like a banking app's home: the stat tiles first, as on a computer
// (Bills and Budget side by side, what needs doing this week, then the two money tiles full width; owner
// 2026-12-17), what needs attention, then the line to the assistant (owner 2026-12-18: the numbers before the
// chat, a server notice one line), the shortcuts, the month's net, the five largest accounts as a list,
// spending by category, then the latest entries, in one column. Every section is a card with its title inside,
// the computer's cards stacked (owner 2026-12-08, audit 009 #2). The cash flow chart is the computer's only:
// its chart library is the heaviest part of a page, and Accounts has the same chart per account.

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
        <StatTiles data={data} moneyClassName="col-span-2" actionsFirst />
      </div>
      <Tile labelledBy="dash-attention" header={<AttentionHeader data={data} />} bodyClassName="p-3">
        <Attention data={data} />
      </Tile>
      <QuickChat locale={data.locale} text={{ title: data.messages.chat.title, placeholder: data.messages.chat.placeholder, send: data.messages.chat.send, failed: data.messages.errors.STORAGE, ask: data.messages.chat.quickAsk }} />
      <Shortcuts data={data} />
      <OverviewTile data={data} />
      <NetPanel data={data} />
      <Tile labelledBy="dash-accounts" header={<AccountsHeader data={data} />} bodyClassName="p-0">
        {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountList data={data} framed={false} />}
      </Tile>
      <Tile labelledBy="dash-spending" header={<SpendingHeader data={data} />}>
        <Spending data={data} />
      </Tile>
      <Tile labelledBy="dash-recent" header={<RecentHeader data={data} />} bodyClassName="p-0">
        {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} framed={false} />}
      </Tile>
      <ActivityTile data={data} />
      <TodosTile data={data} />
    </div>
  );
}
