import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import { AccountStrip, AccountsHeader, Greeting, NetPanel, RecentHeader, RecentList, Shortcuts, SyncNotice } from "./dashboard-parts";

// Home on a phone or tablet (DESIGN.md §5), like a banking app's home: the month's net, four shortcuts,
// the accounts as cards that scroll sideways, then the latest entries, in one column.

export function DashboardPhone({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="phone" className="flex flex-col gap-6 p-4">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <NetPanel data={data} />
      <Shortcuts data={data} />
      <section aria-labelledby="dash-accounts" className="flex min-w-0 flex-col gap-3">
        <AccountsHeader data={data} />
        {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountStrip data={data} />}
      </section>
      <section aria-labelledby="dash-recent" className="flex min-w-0 flex-col gap-3">
        <RecentHeader data={data} />
        {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} />}
      </section>
    </div>
  );
}
