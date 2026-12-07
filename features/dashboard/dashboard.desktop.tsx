import { ReceiptTextIcon, WalletIcon } from "lucide-react";
import { EmptyState } from "@/components/states";
import { cn } from "cn";
import type { DashboardData } from "./dashboard.data";
import {
  AccountList,
  AccountsHeader,
  Attention,
  AttentionHeader,
  CashFlowChart,
  CashFlowHeader,
  Greeting,
  NetPanel,
  RecentHeader,
  RecentList,
  Spending,
  SpendingHeader,
  StatTiles,
  SyncNotice,
} from "./dashboard-parts";

// Home on a computer (DESIGN.md §5): one 12-column grid of cards, after the owner's draft (owner
// 2026-12-07), no shortcuts (the sidebar has the pages). Row by row: the month's net with its running
// line (4) beside the cash flow, as many months as the card is wide (8); four stat tiles (3 each); what needs attention (4) beside spending by
// category (8); the accounts (4) beside the latest entries (8). A list card keeps its header and
// scrolls inside when it overflows. Below lg the cards stack, the stat tiles two by two.

export function DashboardDesktop({ data }: { data: DashboardData }) {
  const t = data.messages.dashboard;
  return (
    <div data-ux="desktop" className="flex flex-col gap-6 px-6 pt-4 pb-8">
      <Greeting data={data} />
      <SyncNotice data={data} />
      <div className="grid grid-cols-12 gap-4">
        <NetPanel data={data} className="col-span-12 lg:col-span-4" />
        <Tile labelledBy="dash-flow" header={<CashFlowHeader data={data} />} className="col-span-12 lg:col-span-8" scroll={false}>
          <CashFlowChart data={data} />
        </Tile>

        <StatTiles data={data} className="col-span-12 sm:col-span-6 lg:col-span-3" />

        <Tile
          labelledBy="dash-attention"
          header={<AttentionHeader data={data} />}
          className="col-span-12 lg:col-span-4"
          bodyClassName="p-3"
        >
          <Attention data={data} />
        </Tile>
        <Tile labelledBy="dash-spending" header={<SpendingHeader data={data} />} className="col-span-12 lg:col-span-8" scroll={false}>
          <Spending data={data} />
        </Tile>

        <Tile labelledBy="dash-accounts" header={<AccountsHeader data={data} />} className="col-span-12 lg:col-span-4" bodyClassName="max-h-96">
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
          className="col-span-12 max-h-144 lg:col-span-8 lg:h-0 lg:max-h-none lg:min-h-full"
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

/** A dashboard card: the header stays put; a list body scrolls when it is longer than the card. */
function Tile({
  labelledBy,
  header,
  className,
  bodyClassName,
  scroll = true,
  children,
}: {
  labelledBy: string;
  header: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Off for a chart or a short list that always fits: then the body is plain, with padding. */
  scroll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn("flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card", className)}>
      <div className="border-b px-4 py-3">{header}</div>
      {scroll ? (
        // focusable so the list can be scrolled with the keyboard
        <div
          role="region"
          aria-labelledby={labelledBy}
          tabIndex={0}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            bodyClassName,
          )}
        >
          {children}
        </div>
      ) : (
        <div className={cn("min-h-0 flex-1 p-4", bodyClassName)}>{children}</div>
      )}
    </section>
  );
}
