"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  createExpandedRowModel,
  flexRender,
  rowExpandingFeature,
  tableFeatures,
  useTable,
  type Row,
} from "@tanstack/react-table";
import { ArrowLeftRightIcon, ChevronRightIcon, PlusIcon, ReceiptTextIcon, SearchIcon, SplitIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { Money } from "@/components/money";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { fetchTransactions } from "./transaction.actions";
import {
  dayLabel,
  emptyFilter,
  monthLabel,
  pageParams,
  recentMonths,
  toListRows,
  toQueryFilter,
  transactionsKey,
  type ListFilter,
  type ListRow,
  type Lookups,
} from "./transaction.view";
import { TransactionSheet, type FormTarget } from "./transaction-form";
import { EmptyState } from "@/components/states";

// The transactions list (R1.5, docs/02-DESIGN.md §3.6): filters, rows under date headers, transfers and
// splits collapsed into one line that expands, "Load more". Pages come from TanStack Query, prefetched
// by the screen; a save invalidates them and refreshes the server parts (balances).

export interface TransactionsText {
  t: Messages["transactions"];
  common: Messages["common"];
  people: Messages["people"];
  types: Messages["transactionTypes"];
  errors: Messages["errors"];
}


type Density = "comfortable" | "compact";
const DENSITY_KEY = "prime.transactions.density";

const features = tableFeatures({ rowExpandingFeature, expandedRowModel: createExpandedRowModel() });
const column = createColumnHelper<typeof features, ListRow>();

export function TransactionList({
  lookups,
  initialFilter,
  lockedAccountAppId,
  text,
}: {
  lookups: Lookups;
  initialFilter: ListFilter;
  /** On an account's page: the list shows that account only and its filter is hidden. */
  lockedAccountAppId?: string;
  text: TransactionsText;
}) {
  const { t, common, people } = text;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState(initialFilter.text);
  const [density, setDensity] = useState<Density>("comfortable");
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem(DENSITY_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (saved === "compact" || saved === "comfortable") setDensity(saved);
  }, []);

  // the search waits for a pause in typing
  useEffect(() => {
    const timer = setTimeout(() => setFilter((f) => (f.text === search ? f : { ...f, text: search })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (highlight.length === 0) return;
    const timer = setTimeout(() => setHighlight([]), 1200);
    return () => clearTimeout(timer);
  }, [highlight]);

  const query = useInfiniteQuery({
    queryKey: transactionsKey(filter),
    queryFn: async ({ pageParam }) => {
      const result = await fetchTransactions(toQueryFilter(filter), pageParam);
      if (!result.ok) throw new Error(result.error.code);
      return result.data;
    },
    ...pageParams(),
  });

  const typeOf = useMemo(() => {
    const map = new Map(lookups.categories.map((c) => [c.appId, c.type]));
    return (id: string) => map.get(id);
  }, [lookups.categories]);
  const categoryName = useMemo(() => new Map(lookups.categories.map((c) => [c.appId, c.name])), [lookups.categories]);
  const accountById = useMemo(() => new Map(lookups.accounts.map((a) => [a.appId, a])), [lookups.accounts]);

  const rows = useMemo(
    () =>
      toListRows(
        query.data?.pages.flatMap((page) => page.rows) ?? [],
        typeOf,
        (id) => accountById.get(id)?.currency,
      ),
    [query.data, typeOf, accountById],
  );

  /** A plain row or a leg opens the form; a group opens or closes. */
  function openRow(row: Row<typeof features, ListRow>) {
    if (row.original.kind === "group") row.toggleExpanded();
    else
      setTarget({
        kind: "edit",
        entry: row.original.entry,
        legCount: row.depth > 0 ? (row.getParentRow()?.original.legs.length ?? 2) : 1,
      });
  }

  const columns = column.columns([
        column.display({
          id: "category",
          header: t.columns.category,
          cell: ({ row }) => categoryCell(row),
        }),
        column.display({ id: "description", header: t.columns.description, cell: ({ row }) => row.original.entry.description }),
        column.display({ id: "account", header: t.columns.account, cell: ({ row }) => accountLine(row.original) }),
        column.display({ id: "person", header: t.columns.person, cell: ({ row }) => people[row.original.entry.person] }),
        column.display({
          id: "amount",
          header: () => <span className="block text-right">{t.columns.amount}</span>,
          cell: ({ row }) => (
            <span className="flex flex-col items-end gap-0.5">
              {row.original.amount ? (
                <Money
                  amount={row.original.amount.value}
                  currency={row.original.amount.currency}
                  format={lookups.format}
                  tone={row.original.tone}
                  signed
                />
              ) : (
                <span className="text-muted-foreground">·</span>
              )}
              <span className="text-xs text-muted-foreground md:hidden">{people[row.original.entry.person]}</span>
            </span>
          ),
        }),
      ]);

  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    getSubRows: (row) => row.subRows,
  });

  function accountLine(row: ListRow): string {
    if (row.kind === "group" && row.tone === "transfer") {
      const out = row.legs.find((leg) => typeOf(leg.categoryAppId) === "TRANSFER_OUT") ?? row.legs[0];
      const into = row.legs.find((leg) => leg !== out) ?? row.legs[1];
      return `${accountById.get(out.accountAppId)?.name ?? "?"} → ${accountById.get(into.accountAppId)?.name ?? "?"}`;
    }
    return accountById.get(row.entry.accountAppId)?.name ?? "?";
  }

  function categoryCell(tableRow: Row<typeof features, ListRow>) {
    const row = tableRow.original;
    const expanded = tableRow.getIsExpanded();
    const isGroup = row.kind === "group";
    const name = isGroup
      ? row.tone === "transfer"
        ? t.transferOf
        : t.splitOf.replace("{count}", String(row.legs.length))
      : (categoryName.get(row.entry.categoryAppId) ?? "?");
    const second = [row.entry.description, accountLine(row)].filter(Boolean).join(" · ");
    return (
      <div className={`flex items-center gap-2 ${row.kind === "leg" ? "pl-6" : ""}`}>
        {isGroup && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={(event) => {
              event.stopPropagation();
              tableRow.toggleExpanded();
            }}
            aria-expanded={expanded}
            aria-label={(expanded ? t.hideLegs : t.legs).replace("{count}", String(row.legs.length))}
            // centered on the label; the negative margin keeps a group row as tall as a plain row
            className="-my-1.5"
          >
            <ChevronRightIcon className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
          </Button>
        )}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            openRow(tableRow);
          }}
          className="flex min-w-0 flex-col items-start gap-0.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-1.5 font-medium">
            {isGroup && (row.tone === "transfer" ? <ArrowLeftRightIcon className="size-4" /> : <SplitIcon className="size-4" />)}
            {name}
          </span>
          <span className="max-w-full truncate text-xs text-muted-foreground md:hidden">{second}</span>
        </button>
      </div>
    );
  }

  const isFiltered =
    filter.accountAppId !== (lockedAccountAppId ?? null) ||
    filter.categoryAppId !== null ||
    filter.person !== null ||
    filter.text !== "" ||
    filter.minAmount !== null ||
    filter.maxAmount !== null;

  function saved(ids: string[]) {
    setHighlight(ids);
    void queryClient.invalidateQueries({ queryKey: ["transactions"] });
    router.refresh();
  }

  const cellPadding = density === "compact" ? "py-1.5" : "py-3";
  const tableRows = table.getRowModel().rows;
  const months = useMemo(() => recentMonths(lookups.today), [lookups.today]);
  const activeAccounts = lookups.accounts.filter((a) => a.active || a.appId === filter.accountAppId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.filters.search}
            aria-label={t.filters.search}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <ToggleGroup
            value={[density]}
            onValueChange={(value: string[]) => {
              const next = value[0] as Density | undefined;
              if (!next) return;
              setDensity(next);
              localStorage.setItem(DENSITY_KEY, next);
            }}
            aria-label={t.density.label}
            variant="outline"
          >
            <ToggleGroupItem value="comfortable">{t.density.comfortable}</ToggleGroupItem>
            <ToggleGroupItem value="compact">{t.density.compact}</ToggleGroupItem>
          </ToggleGroup>
          <Button onClick={() => setTarget({ kind: "new", accountAppId: lockedAccountAppId ?? null })}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <ChoiceSelect
          id="filter-month"
          aria-label={t.filters.period}
          value={filter.month}
          onValueChange={(month) => setFilter((f) => ({ ...f, month }))}
          choices={[{ value: "", label: t.filters.allTime }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))]}
        />
        {!lockedAccountAppId && (
          <ChoiceSelect<string | null>
            id="filter-account"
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

      {query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-6 text-sm">
          <span className="text-destructive">{text.errors.STORAGE}</span>
          <Button variant="outline" onClick={() => void query.refetch()}>
            {common.retry}
          </Button>
        </div>
      ) : query.isPending ? (
        <p role="status" className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">
          {common.loading}
        </p>
      ) : tableRows.length === 0 ? (
        <EmptyState
          icon={<ReceiptTextIcon />}
          caption={isFiltered ? t.emptyFiltered : t.empty}
          action={
            isFiltered ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setFilter({ ...emptyFilter(filter.month), accountAppId: lockedAccountAppId ?? null });
                }}
              >
                {t.clearFilters}
              </Button>
            ) : (
              <Button onClick={() => setTarget({ kind: "new", accountAppId: lockedAccountAppId ?? null })}>
                <PlusIcon /> {t.add}
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader className="sr-only md:not-sr-only">
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="hover:bg-transparent">
                  {group.headers.map((header) => (
                    <TableHead key={header.id} className={hiddenOnPhone(header.column.id)}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {tableRows.map((row, index) => {
                const previous = tableRows[index - 1];
                const newDay =
                  row.depth === 0 && (!previous || previous.original.date.getTime() !== row.original.date.getTime());
                const lit = row.original.legs.some((leg) => highlight.includes(leg.appId));
                return (
                  <Fragment key={row.id}>
                    {newDay && (
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead colSpan={5} scope="colgroup" className="h-8 text-xs font-medium text-muted-foreground">
                          {dayLabel(row.original.date, lookups.today, t)}
                        </TableHead>
                      </TableRow>
                    )}
                    <TableRow
                      onClick={() => openRow(row)}
                      className={`cursor-pointer transition-colors duration-1000 ${lit ? "bg-highlight" : ""}`}
                    >
                      {row.getAllCells().map((cell) => (
                        <TableCell key={cell.id} className={`${cellPadding} ${hiddenOnPhone(cell.column.id)} whitespace-normal`}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {query.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? common.loading : common.loadMore}
        </Button>
      )}

      <TransactionSheet
        target={target}
        onClose={() => setTarget(null)}
        onSaved={saved}
        lookups={lookups}
        text={text}
      />
    </div>
  );
}

/** Description, account and person have their own columns from `md` up; on a phone they sit in the two-line row. */
function hiddenOnPhone(columnId: string): string {
  return columnId === "description" || columnId === "account" || columnId === "person" ? "hidden md:table-cell" : "";
}
