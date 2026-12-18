import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import { Greeting, SyncNotice } from "./dashboard-parts";
import { AccountList, AccountsHeader, Attention, AttentionHeader, CashFlowChart, CashFlowHeader, RecentHeader, RecentList, Spending, SpendingHeader } from "./dashboard-lists";
import { NetPanel, StatTiles } from "./dashboard-stats";
import { Tile } from "./dashboard-tile";
import { QuickChat } from "./quick-chat";
import { ActivityTile, OverviewTile, TodosTile } from "./dashboard-overview";

// Home on a computer (DESIGN.md §5): one 12-column grid of cards, after the owner's draft (owner
// 2026-12-07), no shortcuts (the sidebar has the pages). A server notice is one line under the greeting; the
// line to the assistant sits under the stat tiles (owner 2026-12-18). Then row by row (owner 2026-12-17, audit 2026-12-16:
// the key numbers first, top left, where the eye starts): four stat tiles (3 each); the month's net with its
// running line (4) beside the cash flow, as many months as the card is wide (8); what needs attention (4)
// beside spending by category (8); the accounts (4) beside the latest entries (8). A list card keeps its
// header and scrolls inside when it overflows. Below lg the cards stack, the stat tiles two by two.

export function DashboardDesktop({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 px-6 pt-4 pb-8">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <div className="grid grid-cols-12 gap-4">
        <StatTiles data={data} className="col-span-12 sm:col-span-6 lg:col-span-3" />
        <div className="col-span-12">
          <QuickChat locale={data.locale} text={{ title: data.messages.chat.title, placeholder: data.messages.chat.placeholder, send: data.messages.chat.send, failed: data.messages.errors.STORAGE, ask: data.messages.chat.quickAsk }} />
        </div>

        <NetPanel data={data} className="col-span-12 lg:col-span-4" />
        <Tile labelledBy="dash-flow" header={<CashFlowHeader data={data} />} className="col-span-12 lg:col-span-8">
          <CashFlowChart data={data} />
        </Tile>

        <Tile
          labelledBy="dash-attention"
          header={<AttentionHeader data={data} />}
          scroll
          className="col-span-12 lg:col-span-4"
          bodyClassName="p-3"
        >
          <Attention data={data} />
        </Tile>
        <Tile labelledBy="dash-spending" header={<SpendingHeader data={data} />} className="col-span-12 lg:col-span-8">
          <Spending data={data} />
        </Tile>

        <Tile labelledBy="dash-accounts" header={<AccountsHeader data={data} />} className="col-span-12 lg:col-span-4" bodyClassName="p-0">
          {data.active.length === 0 ? (
            <EmptyState icon={<WalletIcon />} caption={t.noAccounts} />
          ) : (
            <AccountList data={data} framed={false} />
          )}
        </Tile>
        {/* h-0 + min-h-full: the accounts set the row's height, and the entries scroll inside it */}
        <Tile
          labelledBy="dash-recent"
          header={<RecentHeader data={data} />}
          scroll
          className="col-span-12 max-h-144 lg:col-span-8 lg:h-0 lg:max-h-none lg:min-h-full"
        >
          {data.latest.length === 0 ? (
            <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} />
          ) : (
            <RecentList data={data} framed={false} />
          )}
        </Tile>

        {/* the rest of the household beside who changed what (Developers) or the open to-dos (everyone else; owner 2026-12-17) */}
        <OverviewTile data={data} className="col-span-12 lg:col-span-6" />
        <ActivityTile data={data} scroll className="col-span-12 max-h-96 lg:col-span-6" />
        <TodosTile data={data} scroll className="col-span-12 max-h-96 lg:col-span-6" />
      </div>
    </div>
  );
}
