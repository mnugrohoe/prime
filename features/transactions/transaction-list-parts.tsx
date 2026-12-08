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
import { useState } from "react";
import { CoinsIcon, TagIcon, UserIcon, WalletIcon } from "lucide-react";
import { Filters } from "@/components/reui/filters/filters";
import type { FilterField, FilterLabels, FilterOperator, FilterQuery } from "@/components/reui/filters/filters-types";
import { DateRangeField } from "@/components/date-range-field";
import { persons } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { ListSkeleton } from "@/components/states";
import { fullName, treeOrder } from "@/features/categories/client";
import type { Lookups } from "./transaction.view";
import { AT_LEAST, AT_MOST, BETWEEN, chipsOf, chipsToQuery, IS, IS_NOT, queryToChips, sameChips } from "./transaction-filter-chips";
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

/** ReUI's filter labels from the messages (components/reui/filters/filters-i18n.tsx keeps English for the rest). */
export function chipLabels(c: Messages["transactions"]["filters"]["chips"]): Partial<FilterLabels> {
  const fill = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, String(v)), text);
  return {
    addFilter: c.add,
    addCondition: c.add,
    clearAll: c.clearAll,
    searchFields: c.searchFields,
    searchOptions: c.searchOptions,
    searchOperators: c.searchOptions,
    back: c.back,
    clear: c.clear,
    apply: c.apply,
    discard: c.discard,
    empty: c.empty,
    loading: c.loading,
    loadingMore: c.loadingMore,
    loadMore: c.loadMore,
    error: c.error,
    retry: c.retry,
    remove: c.remove,
    chipMenu: (field) => fill(c.chipMenu, { field }),
    filtersLabel: c.filters,
    fieldsLabel: c.fields,
    actionsLabel: c.actions,
    valuePlaceholder: c.valuePlaceholder,
    selectPlaceholder: c.selectPlaceholder,
    noValue: c.noValue,
    selectCondition: c.selectCondition,
    incomplete: c.incomplete,
    valueCount: (count) => fill(c.valueCount, { count }),
    valueRange: (from, to) => fill(c.valueRange, { from, to }),
    rangeFrom: (field) => fill(c.rangeFrom, { field }),
    rangeTo: (field) => fill(c.rangeTo, { field }),
    rangeSeparator: c.rangeSeparator,
    negated: (operator) => fill(c.negated, { operator }),
    negate: c.negate,
    duplicate: c.duplicate,
    issueOperator: c.issueOperator,
    issueValue: c.issueValue,
    issueRange: c.issueRange,
    issueRangeOrder: c.issueRangeOrder,
    countAnnouncement: (count) => (count === 1 ? c.countOne : fill(c.countOther, { count })),
    resultsAnnouncement: (count) => (count === 1 ? c.resultsOne : fill(c.resultsOther, { count })),
    itemCount: (count) => fill(c.itemCount, { count }),
    branchAffordance: c.branch,
    readOnly: c.readOnly,
  };
}

/**
 * The period, then the filter chips (ReUI filters, the chip row): account, category and person "is" or
 * "is not" some picks, the amount at least, at most or between. `className` lays them out.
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
  const chips = chipsOf(filter);
  const [query, setQuery] = useState<FilterQuery>(() => chipsToQuery(chips));
  // a change from outside (Clear filters, the phone's sheet opened again) rebuilds the chips
  if (!sameChips(queryToChips(query), chips)) setQuery(chipsToQuery(chips));

  const picked = (pick: { ids: string[] } | null, id: string) => pick?.ids.includes(id) ?? false;
  const amount = new Intl.NumberFormat(lookups.locale, { maximumFractionDigits: 2 });
  const pickOperators: FilterOperator[] = [
    { value: IS, label: c.is, arity: "many", inverse: IS_NOT },
    { value: IS_NOT, label: c.isNot, arity: "many", inverse: IS },
  ];
  const fields: FilterField[] = [
    ...(lockedAccountAppId
      ? []
      : [
          {
            id: "account",
            label: t.filters.account,
            icon: <WalletIcon />,
            type: "select" as const,
            operators: pickOperators,
            className: "w-72",
            options: lookups.accounts
              .filter((a) => a.active || picked(filter.accounts, a.appId))
              .map((a) => ({ value: a.appId, label: a.name, description: a.currency })),
          },
        ]),
    {
      id: "category",
      label: t.filters.category,
      icon: <TagIcon />,
      type: "select",
      operators: pickOperators,
      className: "w-72",
      // a group is listed before its children and finds their rows too (docs/19-CATEGORIES.md)
      options: treeOrder(lookups.categories.filter((cat) => cat.active || picked(filter.categories, cat.appId))).map((cat) => ({
        value: cat.appId,
        label: fullName(cat, lookups.categories),
        description: types[cat.type],
      })),
    },
    {
      id: "person",
      label: t.filters.person,
      icon: <UserIcon />,
      type: "select",
      operators: pickOperators,
      searchable: false,
      options: persons.map((p) => ({ value: p, label: people[p] })),
    },
    {
      id: "amount",
      label: t.filters.amount,
      icon: <CoinsIcon />,
      type: "number",
      operators: [
        { value: AT_LEAST, label: c.atLeast, arity: "one" },
        { value: AT_MOST, label: c.atMost, arity: "one" },
        { value: BETWEEN, label: c.between, arity: "range" },
      ],
      valueText: ({ values, labels }) => {
        const shown = values.map((v) => (typeof v === "number" ? amount.format(v) : "…"));
        return shown.length === 2 ? labels.valueRange(shown[0], shown[1]) : (shown[0] ?? "");
      },
      renderValue: ({ values, labels }) => {
        const shown = values.map((v) => (typeof v === "number" ? amount.format(v) : "…"));
        return <span className="tabular-nums">{shown.length === 2 ? labels.valueRange(shown[0], shown[1]) : shown[0]}</span>;
      },
    },
  ];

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
      <Filters
        fields={fields}
        query={query}
        onQueryChange={(next) => {
          setQuery(next);
          const nextChips = queryToChips(next);
          if (!sameChips(nextChips, chips)) setFilter((f) => ({ ...f, ...nextChips }));
        }}
        labels={chipLabels(c)}
        className="min-w-0 flex-1"
      />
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
