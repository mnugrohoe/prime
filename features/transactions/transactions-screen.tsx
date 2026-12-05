import type { Metadata } from "next";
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
  };
}

/** The list with its first page prefetched; also used on an account's page. */
export async function TransactionsBoard({ filter, lockedAccountAppId }: { filter?: Partial<ListFilter>; lockedAccountAppId?: string }) {
  const [user, messages, device] = await Promise.all([requireSession(), getMessages(), getDevice()]);
  const lookups = await loadLookups(user);
  // all time by default (owner, 2026-12-05): newest first, 50 rows a page with "Load more"
  const initialFilter: ListFilter = { ...emptyFilter(""), ...filter };
  const queryClient = getServerQueryClient();
  await queryClient.prefetchInfiniteQuery({
    queryKey: transactionsKey(initialFilter),
    queryFn: ({ pageParam }) => listTransactions(toQueryFilter(initialFilter), pageParam),
    ...pageParams(),
  });
  const List = device === "phone" ? TransactionListPhone : TransactionListDesktop;
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <List
        lookups={lookups}
        initialFilter={initialFilter}
        lockedAccountAppId={lockedAccountAppId}
        text={transactionsText(messages)}
      />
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
    <div className="flex flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.description}</p>
      </header>
      <TransactionsBoard />
    </div>
  );
}
