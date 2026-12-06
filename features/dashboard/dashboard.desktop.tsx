import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import type { DashboardData } from "./dashboard.data";
import {
  AccountList,
  AccountsHeader,
  Greeting,
  NetPanel,
  RecentHeader,
  RecentList,
  SyncNotice,
} from "./dashboard-parts";

// Home on a computer (DESIGN.md §5): a 12-column grid of tiles, no shortcuts (the sidebar has the
// pages). The month's net (4 columns) sits above the accounts (4 columns); the latest entries take the
// other 8 columns over both rows. Each tile keeps its header and scrolls its list when it overflows.
// Below lg the tiles stack at full width.

export function DashboardDesktop({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 px-6 pt-4 pb-8">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <div className="grid grid-cols-12 gap-4 lg:grid-rows-[auto_minmax(18rem,1fr)]">
        <NetPanel data={data} className="col-span-12 lg:col-span-4" />
        <Tile
          labelledBy="dash-accounts"
          header={<AccountsHeader data={data} />}
          className="col-span-12 lg:col-span-4 lg:row-start-2"
          bodyClassName="max-h-96"
        >
          {data.active.length === 0 ? (
            <EmptyState icon={<WalletIcon />} caption={t.noAccounts} />
          ) : (
            <AccountList data={data} framed={false} />
          )}
        </Tile>
        {/* h-0 + min-h-full: the left column sets the height, and the list scrolls inside it */}
        <Tile
          labelledBy="dash-recent"
          header={<RecentHeader data={data} />}
          className="col-span-12 max-h-144 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1 lg:h-0 lg:max-h-none lg:min-h-full"
        >
          {data.latest.length === 0 ? (
            <EmptyState icon={<ReceiptTextIcon />} caption={t.noRecent} />
          ) : (
            <RecentList data={data} framed={false} />
          )}
        </Tile>
      </div>
    </div>
  );
}

/** A dashboard tile: the header stays put, the body scrolls when its list is longer than the tile. */
function Tile({
  labelledBy,
  header,
  className,
  bodyClassName,
  children,
}: {
  labelledBy: string;
  header: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card ${className ?? ""}`}
    >
      <div className="border-b px-4 py-3">{header}</div>
      {/* focusable so the list can be scrolled with the keyboard */}
      <div
        role="region"
        aria-labelledby={labelledBy}
        tabIndex={0}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${bodyClassName ?? ""}`}
      >
        {children}
      </div>
    </section>
  );
}
