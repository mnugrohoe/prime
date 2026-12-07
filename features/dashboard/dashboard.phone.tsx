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

// Home on a phone or tablet (DESIGN.md §5), like a banking app's home: the month's net, four shortcuts,
// the stat tiles two by two, what needs attention, the accounts as cards that scroll sideways, spending
// by category, then the latest entries, in one column. The cash flow chart is the computer's only: its
// chart library is the heaviest part of a page, and Accounts has the same chart per account.

export function DashboardPhone({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="phone" className="flex flex-col gap-6 p-4">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <NetPanel data={data} />
      <Shortcuts data={data} />
      <div className="grid grid-cols-2 gap-3">
        <StatTiles data={data} />
      </div>
      <section aria-labelledby="dash-attention" className="flex min-w-0 flex-col gap-3">
        <AttentionHeader data={data} />
        <Attention data={data} />
      </section>
      <section aria-labelledby="dash-accounts" className="flex min-w-0 flex-col gap-3">
        <AccountsHeader data={data} />
        {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountStrip data={data} />}
      </section>
      <section aria-labelledby="dash-spending" className="flex min-w-0 flex-col gap-3">
        <SpendingHeader data={data} />
        <div className="rounded-xl border bg-card p-4">
          <Spending data={data} />
        </div>
      </section>
      <section aria-labelledby="dash-recent" className="flex min-w-0 flex-col gap-3">
        <RecentHeader data={data} />
        {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} />}
      </section>
    </div>
  );
}
