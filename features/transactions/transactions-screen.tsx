import type { Metadata } from "next";
import type { ReactNode } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import { getServerQueryClient } from "@/lib/query/server";
import { requireSession } from "@/features/auth";
import { loadLookups } from "./transaction.lookups";
import { listTransactions } from "./transaction.queries";
import { emptyFilter, pageParams, toQueryFilter, transactionsKey, type ListFilter } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";
import { TransactionListDesktop } from "./transaction-list.desktop";
import { TransactionListPhone } from "./transaction-list.phone";

// Transactions (R1.5 to R1.7, docs/02-DESIGN.md §3.6): the first page is read here and handed to
// TanStack Query, so the list shows at once and "Load more" continues on the client. The phone gets
// the row list, the desktop the table (DESIGN.md §5); only the one for the device is sent.

export async function generateMetadata(): Promise<Metadata> {
  const { transactions } = await getMessages();
  return { title: transactions.title };
}

export function transactionsText(messages: Messages): TransactionsText {
  return {
    t: messages.transactions,
    common: messages.common,
    people: messages.people,
    types: messages.transactionTypes,
    errors: messages.errors,
    views: messages.common.views,
    charts: messages.accounts.charts,
  };
}

/** The list with its first page prefetched; also used on an account's page. */
export async function TransactionsBoard({
  filter,
  lockedAccountAppId,
  fill = false,
  head,
  aside,
}: {
  filter?: Partial<ListFilter>;
  lockedAccountAppId?: string;
  /** Desktop: fill the page's height so only the table scrolls. */
  fill?: boolean;
  /** Desktop only: above the list, beside the side column (see TransactionListDesktop). */
  head?: ReactNode;
  /** Desktop only: a side column that also takes the list's search and filters (Reconcile). */
  aside?: ReactNode;
}) {
  const [user, messages, device] = await Promise.all([requireSession(), getMessages(), getDevice()]);
  const lookups = await loadLookups(user);
  // all time by default (owner, 2026-12-05): newest first, 50 rows a page with "Load more"
  const initialFilter: ListFilter = { ...emptyFilter(), ...filter };
  const queryClient = getServerQueryClient();
  await queryClient.prefetchInfiniteQuery({
    queryKey: transactionsKey(initialFilter),
    queryFn: ({ pageParam }) => listTransactions(toQueryFilter(initialFilter), pageParam),
    ...pageParams(),
  });
  const props = { lookups, initialFilter, lockedAccountAppId, text: transactionsText(messages) };
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {device === "phone" ? <TransactionListPhone {...props} /> : <TransactionListDesktop {...props} fill={fill} head={head} aside={aside} />}
    </HydrationBoundary>
  );
}

export async function TransactionsScreen() {
  const [{ transactions: t }, device] = await Promise.all([getMessages(), getDevice()]);
  // a phone keeps the title short, so the list starts high on the screen
  return device === "phone" ? (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
      <TransactionsBoard />
    </div>
  ) : (
    // the toolbar belongs to the list, so the title sits close to it (gap-4, not the section gap).
    // The page is exactly the window under the top bar: the title and toolbar stay, the table card takes
    // the rest (flex-1 min-h-0) and scrolls on its own (owner 2026-12-05).
    <div className="flex h-[calc(100svh-var(--top-bar))] flex-col gap-4 px-6 pt-4 pb-6">
      <h1 className="shrink-0 font-heading text-xl font-semibold">{t.title}</h1>
      <TransactionsBoard fill />
    </div>
  );
}
