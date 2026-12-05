import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import { AccountList, AccountsHeader, Greeting, NetPanel, RecentHeader, RecentList } from "./dashboard-parts";

// Home on a computer (DESIGN.md §5): the sidebar has the pages, so no shortcuts. The month's net and
// the accounts list sit on the left, the latest entries on the right.

export function DashboardDesktop({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 p-6">
      <Greeting data={data} />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <NetPanel data={data} />
          <section aria-labelledby="dash-accounts" className="flex flex-col gap-3">
            <AccountsHeader data={data} />
            {data.active.length === 0 ? <EmptyState icon={<WalletIcon />} caption={t.noAccounts} /> : <AccountList data={data} />}
          </section>
        </div>
        <section aria-labelledby="dash-recent" className="flex min-w-0 flex-col gap-3 lg:col-span-3">
          <RecentHeader data={data} />
          {data.latest.length === 0 ? <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} /> : <RecentList data={data} />}
        </section>
      </div>
    </div>
  );
}
