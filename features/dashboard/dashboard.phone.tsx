import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import {
  AccountStrip,
  AccountsHeader,
  Attention,
  AttentionHeader,
  Greeting,
  NetPanel,
  RecentHeader,
  RecentList,
  Shortcuts,
  Spending,
  SpendingHeader,
  StatTiles,
  SyncNotice,
} from "./dashboard-parts";
import { Tile } from "./dashboard-tile";

// Home on a phone or tablet (DESIGN.md §5), like a banking app's home: the month's net, four shortcuts,
// the stat tiles (the two money tiles full width, the count and the percentage side by side), what needs
// attention, the accounts as cards that scroll sideways, spending by category, then the latest entries,
// in one column. Every section is a card with its title inside, the computer's cards stacked (owner
// 2026-12-08, audit 009 #2). The cash flow chart is the computer's only: its chart library is the
// heaviest part of a page, and Accounts has the same chart per account.

export function DashboardPhone({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="phone" className="flex flex-col gap-4 p-4">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <NetPanel data={data} />
      <Shortcuts data={data} />
      <div className="grid grid-cols-2 gap-3">
        <StatTiles data={data} moneyClassName="col-span-2" />
      </div>
      <Tile labelledBy="dash-attention" header={<AttentionHeader data={data} />} bodyClassName="p-3">
        <Attention data={data} />
      </Tile>
      {/* the strip scrolls sideways inside the card: it runs to the card's edges, not the screen's */}
      <Tile labelledBy="dash-accounts" header={<AccountsHeader data={data} />} bodyClassName="p-0 py-4">
        {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountStrip data={data} />}
      </Tile>
      <Tile labelledBy="dash-spending" header={<SpendingHeader data={data} />}>
        <Spending data={data} />
      </Tile>
      <Tile labelledBy="dash-recent" header={<RecentHeader data={data} />} bodyClassName="p-0">
        {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} framed={false} />}
      </Tile>
    </div>
  );
}
