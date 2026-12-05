"use client";

import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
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
import {
  ArrowLeftRightIcon,
  ChevronRightIcon,
  CopyIcon,
  ListTreeIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  ReceiptTextIcon,
  Rows3Icon,
  Rows4Icon,
  SearchIcon,
  SplitIcon,
  Trash2Icon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { Money } from "@/components/money";
import { formatDate } from "@/lib/dates";
import { persons, type Person } from "@/lib/domain";
import { getColorByString } from "@/lib/utils/color";
import type { Messages } from "@/lib/i18n/messages";
import { deleteTransactions, fetchTransactions } from "./transaction.actions";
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
/** What the header rows group by; the grouped field leaves the columns (owner, 2026-12-05). */
type GroupBy = "date" | "person" | "account";
const groupByValues = ["date", "person", "account"] as const;
const GROUP_KEY = "prime.transactions.groupBy";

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
  const [groupBy, setGroupBy] = useState<GroupBy>("date");
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);
  /** Ids of the top-level rows picked with the checkboxes. */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toDelete, setToDelete] = useState<{ items: { appId: string; date: Date }[]; message: string } | null>(null);
  const [deleting, startDeleting] = useTransition();

  useEffect(() => {
    const saved = localStorage.getItem(DENSITY_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (saved === "compact" || saved === "comfortable") setDensity(saved);
    const group = localStorage.getItem(GROUP_KEY);
    if (group === "date" || group === "person" || group === "account") setGroupBy(group);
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

  /** The account a row is filed under: a transfer goes under the account the money left. */
  function accountOfRow(row: ListRow): string {
    if (row.kind === "group" && row.tone === "transfer") {
      const out = row.legs.find((leg) => typeOf(leg.categoryAppId) === "TRANSFER_OUT") ?? row.legs[0];
      return out.accountAppId;
    }
    return row.entry.accountAppId;
  }

  function groupKeyOf(row: ListRow): string {
    if (groupBy === "person") return row.entry.person;
    if (groupBy === "account") return accountOfRow(row);
    return String(row.date.getTime());
  }

  function groupLabelOf(row: ListRow): string {
    if (groupBy === "person") return people[row.entry.person];
    if (groupBy === "account") {
      const account = accountById.get(accountOfRow(row));
      return account ? `${account.name} · ${account.currency}` : "?";
    }
    return dayLabel(row.date, lookups.today, t);
  }

  // rows stay newest first inside each group; the sort is stable
  const groupedRows = useMemo(() => {
    if (groupBy === "date") return rows;
    const rank = (row: ListRow): string =>
      groupBy === "person"
        ? String(persons.indexOf(row.entry.person)).padStart(2, "0")
        : (accountById.get(accountOfRow(row))?.name ?? "~").toLowerCase();
    return [...rows].sort((a, b) => rank(a).localeCompare(rank(b)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- accountOfRow reads typeOf and accountById, listed here
  }, [rows, groupBy, accountById, typeOf]);

  // only rows in view count as selected, so a changed filter never deletes rows the user cannot see
  const topRows = groupedRows;
  const selectedRows = topRows.filter((r) => selected.has(r.id));
  const allSelected = topRows.length > 0 && selectedRows.length === topRows.length;
  const someSelected = selectedRows.length > 0;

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
      id: "select",
      header: () => (
        <Checkbox
          aria-label={t.select.all}
          checked={allSelected}
          indeterminate={someSelected && !allSelected}
          onCheckedChange={(on) => setSelected(on ? new Set(topRows.map((r) => r.id)) : new Set())}
        />
      ),
      cell: ({ row }) =>
        row.depth === 0 ? (
          <span onClick={(event) => event.stopPropagation()} className="flex">
            <Checkbox
              aria-label={t.select.row}
              checked={selected.has(row.id)}
              onCheckedChange={(on) =>
                setSelected((current) => {
                  const next = new Set(current);
                  if (on) next.add(row.id);
                  else next.delete(row.id);
                  return next;
                })
              }
            />
          </span>
        ) : null,
    }),
    column.display({
      id: "date",
      header: t.columns.date,
      cell: ({ row }) => (row.depth === 0 ? <span className="tabular-nums">{formatDate(row.original.date)}</span> : null),
    }),
    column.display({
      id: "person",
      header: () => <span className="sr-only lg:not-sr-only">{t.columns.person}</span>,
      cell: ({ row }) => {
        const name = people[row.original.entry.person];
        return (
          <span className="flex items-center gap-2">
            <Avatar size="sm" aria-hidden>
              <AvatarFallback style={getColorByString(name).style}>{name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="sr-only lg:not-sr-only">{name}</span>
          </span>
        );
      },
    }),
    column.display({
      id: "category",
      header: () => (
        <>
          <span className="lg:hidden">
            {t.columns.category} · {t.columns.description}
          </span>
          <span className="hidden lg:inline">{t.columns.category}</span>
        </>
      ),
      cell: ({ row }) => categoryCell(row),
    }),
    column.display({ id: "description", header: t.columns.description, cell: ({ row }) => row.original.entry.description }),
    column.display({ id: "account", header: t.columns.account, cell: ({ row }) => accountLine(row.original) }),
    column.display({
      id: "amount",
      header: () => <span className="block text-right">{t.columns.amount}</span>,
      cell: ({ row }) => (
        <span className="flex justify-end">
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
        </span>
      ),
    }),
    column.display({
      id: "actions",
      header: () => <span className="sr-only">{t.columns.actions}</span>,
      cell: ({ row }) => rowMenu(row),
    }),
  ]);
  /** The grouped field is in the header rows, so its column goes. */
  const hiddenColumn = groupBy;
  const visibleColumns = columns.filter((c) => c.id !== hiddenColumn);

  const table = useTable({
    features,
    columns: visibleColumns,
    data: groupedRows,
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
    const second = [row.entry.description, groupBy === "account" ? null : accountLine(row)].filter(Boolean).join(" · ");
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
          <span className="max-w-full truncate text-xs text-muted-foreground lg:hidden">{second}</span>
        </button>
      </div>
    );
  }

  /** The ⋯ menu of a row: details (or the linked entries of a group), duplicate, delete. */
  function rowMenu(tableRow: Row<typeof features, ListRow>) {
    const row = tableRow.original;
    const canCopy = row.kind === "single" && row.entry.sourceType == null;
    return (
      <span onClick={(event) => event.stopPropagation()} className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.actions.menu} className="-my-1.5" />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {row.kind === "group" ? (
              <DropdownMenuItem onClick={() => tableRow.toggleExpanded()}>
                <ListTreeIcon /> {tableRow.getIsExpanded() ? t.actions.hideLegs : t.actions.showLegs}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => openRow(tableRow)}>
                <PencilIcon /> {t.actions.details}
              </DropdownMenuItem>
            )}
            {canCopy && (
              <DropdownMenuItem onClick={() => setTarget({ kind: "copy", entry: row.entry })}>
                <CopyIcon /> {t.actions.duplicate}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => askDelete([tableRow])}>
              <Trash2Icon /> {t.actions.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    );
  }

  /** Opens the confirmation for these rows; a leg or a group takes its whole transfer or split. */
  function askDelete(picked: Row<typeof features, ListRow>[]) {
    const items = picked.map((r) => ({ appId: r.original.entry.appId, date: r.original.entry.date }));
    let message: string;
    if (picked.length > 1) message = t.confirmDeleteMany.replace("{count}", String(picked.length));
    else {
      const only = picked[0];
      const legs = only.depth > 0 ? (only.getParentRow()?.original.legs.length ?? 2) : only.original.legs.length;
      message = legs > 1 ? t.confirmDeleteGroup.replace("{count}", String(legs)) : t.confirmDelete;
    }
    setToDelete({ items, message });
  }

  function runDelete() {
    if (!toDelete) return;
    const { items } = toDelete;
    startDeleting(async () => {
      const result = await deleteTransactions(items);
      setToDelete(null);
      if (!result.ok) {
        toast.add({ title: text.errors[result.error.code] ?? text.errors.STORAGE, type: "error" });
        return;
      }
      const { appIds, skipped } = result.data;
      if (appIds.length > 0)
        toast.add({
          title: items.length > 1 ? t.deletedMany.replace("{count}", String(items.length - skipped)) : t.deleted,
          type: "success",
        });
      if (skipped > 0) toast.add({ title: t.skippedMany.replace("{count}", String(skipped)), type: "warning" });
      setSelected(new Set());
      saved([]);
    });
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
  /** The group header to draw before a top-level row, when its group starts there. */
  const headerBefore = new Map<string, string>();
  {
    let last: string | null = null;
    for (const row of tableRows) {
      if (row.depth > 0) continue;
      const key = groupKeyOf(row.original);
      if (key !== last) headerBefore.set(row.id, groupLabelOf(row.original));
      last = key;
    }
  }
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
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            value={[groupBy]}
            onValueChange={(value: string[]) => {
              const next = value[0] as GroupBy | undefined;
              if (!next) return;
              setGroupBy(next);
              localStorage.setItem(GROUP_KEY, next);
            }}
            aria-label={t.groupBy.label}
            variant="outline"
          >
            {groupByValues.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t.groupBy[value]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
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
            {/* icon only: the name is the aria-label and a tooltip */}
            {(["comfortable", "compact"] as const).map((value) => (
              <Tooltip key={value}>
                <TooltipTrigger render={<ToggleGroupItem value={value} aria-label={t.density[value]} />}>
                  {value === "comfortable" ? <Rows3Icon /> : <Rows4Icon />}
                </TooltipTrigger>
                <TooltipContent>{t.density[value]}</TooltipContent>
              </Tooltip>
            ))}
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

      {someSelected && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 text-sm">
          <span role="status" className="font-medium">
            {t.selected.replace("{count}", String(selectedRows.length))}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={() => askDelete(table.getRowModel().rows.filter((r) => r.depth === 0 && selected.has(r.id)))}
          >
            <Trash2Icon /> {t.deleteSelected}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            {t.clearSelection}
          </Button>
        </div>
      )}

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
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="hover:bg-transparent">
                  {group.headers.map((header) => (
                    <TableHead key={header.id} className={columnClass(header.column.id)}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {tableRows.map((row) => {
                const header = headerBefore.get(row.id);
                const lit = row.original.legs.some((leg) => highlight.includes(leg.appId));
                return (
                  <Fragment key={row.id}>
                    {header && (
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead colSpan={visibleColumns.length} scope="colgroup" className="h-8 text-xs font-medium text-muted-foreground">
                          {header}
                        </TableHead>
                      </TableRow>
                    )}
                    <TableRow
                      onClick={() => openRow(row)}
                      className={`cursor-pointer transition-colors duration-1000 ${lit ? "bg-highlight" : ""}`}
                    >
                      {row.getAllCells().map((cell) => (
                        <TableCell key={cell.id} className={`${cellPadding} ${columnClass(cell.column.id)} whitespace-normal`}>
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

/**
 * Column widths and visibility. Description and account have their own columns from `lg` up; on a
 * phone or tablet they sit under the category in one two-line cell (owner preference 2026-12-05).
 */
function columnClass(columnId: string): string {
  switch (columnId) {
    case "select":
      return "w-10 pr-0";
    case "date":
      return "w-28 whitespace-nowrap";
    case "person":
      return "w-12 lg:w-36";
    case "description":
    case "account":
      return "hidden lg:table-cell";
    case "actions":
      return "w-12 pl-0";
    default:
      return "";
  }
}
