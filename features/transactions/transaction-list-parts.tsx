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
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateRangeField } from "@/components/date-range-field";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { ListSkeleton } from "@/components/states";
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
}

/** Period, account, category, person and the amount range. `className` lays them out. */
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
  const { t, common, people } = text;
  const { filter, setFilter } = list;
  const activeAccounts = lookups.accounts.filter((a) => a.active || a.appId === filter.accountAppId);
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
      />
      )}
      {!lockedAccountAppId && (
        <ChoiceSelect<string | null>
          id="filter-account"
          search={common.listSearch}
          aria-label={t.filters.account}
          value={filter.accountAppId}
          onValueChange={(accountAppId) => setFilter((f) => ({ ...f, accountAppId }))}
          choices={[
            { value: null, label: t.filters.anyAccount },
            ...activeAccounts.map((a) => ({ value: a.appId, label: a.name, detail: a.currency })),
          ]}
        />
      )}
      <ChoiceSelect<string | null>
        id="filter-category"
        search={common.listSearch}
        aria-label={t.filters.category}
        value={filter.categoryAppId}
        onValueChange={(categoryAppId) => setFilter((f) => ({ ...f, categoryAppId }))}
        choices={[
          { value: null, label: t.filters.anyCategory },
          ...lookups.categories
            .filter((c) => c.active || c.appId === filter.categoryAppId)
            .map((c) => ({ value: c.appId, label: c.name, detail: text.types[c.type] })),
        ]}
      />
      <ChoiceSelect<Person | null>
        id="filter-person"
        aria-label={t.filters.person}
        value={filter.person}
        onValueChange={(person) => setFilter((f) => ({ ...f, person }))}
        choices={[{ value: null, label: t.filters.anyPerson }, ...persons.map((p) => ({ value: p, label: people[p] }))]}
      />
      <AmountInput
        id="filter-min"
        aria-label={t.filters.minAmount}
        placeholder={t.filters.minAmount}
        value={filter.minAmount}
        onValueChange={(minAmount) => setFilter((f) => ({ ...f, minAmount }))}
        currency="IDR"
        format={lookups.format}
        invalidText={common.calculatorInvalid}
        resultText={common.calculatorResult}
        calculator={common.calculator}
      />
      <AmountInput
        id="filter-max"
        aria-label={t.filters.maxAmount}
        placeholder={t.filters.maxAmount}
        value={filter.maxAmount}
        onValueChange={(maxAmount) => setFilter((f) => ({ ...f, maxAmount }))}
        currency="IDR"
        format={lookups.format}
        invalidText={common.calculatorInvalid}
        resultText={common.calculatorResult}
        calculator={common.calculator}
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
