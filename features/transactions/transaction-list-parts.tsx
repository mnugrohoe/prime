"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertAction, AlertTitle } from "@/components/reui/alert";
import { TriangleAlertIcon } from "lucide-react";
import { CoinsIcon, TagIcon, UserIcon, WalletIcon } from "lucide-react";
import { FacetFilter, RangeFilter } from "@/components/facet-filter";
import { DateRangeField } from "@/components/date-range-field";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { ListSkeleton } from "@/components/states";
import { fullName, treeOrder } from "@/features/categories/client";
import type { Lookups } from "./transaction.view";
import type { TransactionListState } from "./use-transaction-list";

// What the phone list and the desktop table both show (DESIGN.md §5): the filter fields and the
// delete confirmation.

export interface TransactionsText {
  t: Messages["transactions"];
  common: Messages["common"];
  people: Messages["people"];
  types: Messages["transactionTypes"];
  errors: Messages["errors"];
  views: Messages["common"]["views"];
  charts: Messages["accounts"]["charts"];
}

/**
 * The period, then one filter per field (owner 2026-12-17, like Vercel's and Excel's): account, category and
 * person are checklists, any ticked value matches; the amount is a from and to. `className` lays them out.
 */
export function TransactionFilters({
  list,
  lookups,
  lockedAccountAppId,
  text,
  className,
}: {
  list: TransactionListState;
  lookups: Lookups;
  lockedAccountAppId?: string;
  text: TransactionsText;
  className?: string;
}) {
  const { t, common, people, types } = text;
  const c = t.filters.chips;
  const { filter, setFilter } = list;
  const ids = (pick: { ids: string[] } | null) => pick?.ids ?? [];
  const picked = (pick: { ids: string[] } | null, id: string) => ids(pick).includes(id);
  const asPick = <V extends string>(values: V[]) => (values.length ? { not: false, ids: values } : null);
  const facetText = { search: c.searchOptions, selectAll: c.selectAll, clear: c.clear, empty: c.empty };
  const amount = new Intl.NumberFormat(lookups.locale, { maximumFractionDigits: 2 });
  const any = filter.accounts || filter.categories || filter.persons || filter.minAmount !== null || filter.maxAmount !== null;

  return (
    <div className={className}>
      {/* a list with a fixed range (Reconcile) has its dates set by the page */}
      {!filter.from && !filter.to && (
        <DateRangeField
          id="filter-period"
          aria-label={t.filters.period}
          value={filter.period}
          onChange={(period) => setFilter((f) => ({ ...f, period }))}
          locale={lookups.locale}
          text={common.dateRange}
          cancelText={common.cancel}
          periods={["month", "day", "quarter", "year"]}
          maxYear={Number(lookups.today.slice(0, 4))}
          clearLabel={t.filters.allTime}
          className="w-auto min-w-44"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {!lockedAccountAppId && (
          <FacetFilter
            label={t.filters.account}
            icon={<WalletIcon />}
            options={lookups.accounts.filter((a) => a.active || picked(filter.accounts, a.appId)).map((a) => ({ value: a.appId, label: a.name, detail: a.currency }))}
            selected={ids(filter.accounts)}
            onChange={(values) => setFilter((f) => ({ ...f, accounts: asPick(values) }))}
            text={facetText}
          />
        )}
        <FacetFilter
          label={t.filters.category}
          icon={<TagIcon />}
          // a group is listed before its children and finds their rows too (docs/19-CATEGORIES.md)
          options={treeOrder(lookups.categories.filter((cat) => cat.active || picked(filter.categories, cat.appId))).map((cat) => ({
            value: cat.appId,
            label: fullName(cat, lookups.categories),
            detail: types[cat.type],
          }))}
          selected={ids(filter.categories)}
          onChange={(values) => setFilter((f) => ({ ...f, categories: asPick(values) }))}
          text={facetText}
        />
        <FacetFilter
          label={t.filters.person}
          icon={<UserIcon />}
          options={persons.map((p) => ({ value: p, label: people[p] }))}
          selected={ids(filter.persons)}
          onChange={(values) => setFilter((f) => ({ ...f, persons: asPick(values as Person[]) }))}
          text={facetText}
        />
        <RangeFilter
          label={t.filters.amount}
          icon={<CoinsIcon />}
          min={filter.minAmount}
          max={filter.maxAmount}
          onChange={(minAmount, maxAmount) => setFilter((f) => ({ ...f, minAmount, maxAmount }))}
          text={{ from: t.filters.minAmount, to: t.filters.maxAmount, clear: c.clear, apply: c.apply }}
          format={(v) => amount.format(v)}
        />
        {any && (
          <Button variant="ghost" size="sm" onClick={() => setFilter((f) => ({ ...f, accounts: null, categories: null, persons: null, minAmount: null, maxAmount: null }))}>
            {c.clearAll}
          </Button>
        )}
      </div>
    </div>
  );
}

export function DeleteConfirm({ list, text }: { list: TransactionListState; text: TransactionsText }) {
  const { t, common } = text;
  const { toDelete, setToDelete, deleting, runDelete } = list;
  return (
    <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{toDelete?.message}</AlertDialogTitle>
          <AlertDialogDescription>
            {toDelete && toDelete.items.length > 1 ? t.confirmDeleteManyHint : t.confirmDeleteHint}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>{common.cancel}</AlertDialogCancel>
          <Button variant="destructive" disabled={deleting} onClick={runDelete}>
            {deleting ? common.deleting : common.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** True while the list has nothing to show yet: the first load, or it failed before any row came. */
export function listBlocked(list: TransactionListState): boolean {
  return list.query.isPending || (list.query.isError && !list.query.data);
}

/** A failed read of the list, with Retry beside it (under it on a phone). */
function ListError({ text, retry }: { text: TransactionsText; retry: () => void }) {
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon aria-hidden />
      <AlertTitle>{text.errors.STORAGE}</AlertTitle>
      <AlertAction>
        <Button variant="outline" onClick={retry}>
          {text.common.retry}
        </Button>
      </AlertAction>
    </Alert>
  );
}

/** The list's first load (skeleton rows in the list's own shape) or its error, the same on both devices. */
export function ListStatus({ list, text, table = false }: { list: TransactionListState; text: TransactionsText; table?: boolean }) {
  const { query } = list;
  if (query.isError)
    return (
      <ListError text={text} retry={() => void query.refetch()} />
    );
  return <ListSkeleton table={table} count={table ? 10 : 8} />;
}

/**
 * Below the rows: "Load more", or, when a later page or a refresh failed, the error with Retry. The
 * rows already shown stay (F17): a failed page never empties the list.
 */
export function LoadMore({ list, text }: { list: TransactionListState; text: TransactionsText }) {
  const { query } = list;
  // with no rows yet, ListStatus shows the error in the list's place
  if (!query.data) return null;
  if (query.isError)
    return (
      <ListError text={text} retry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())} />
    );
  if (!query.hasNextPage) return null;
  return (
    <Button variant="outline" className="self-center" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? text.common.loading : text.common.loadMore}
    </Button>
  );
}
