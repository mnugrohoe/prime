"use client";

import { CategoryIcon } from "@/features/categories/client";
import dynamic from "next/dynamic";
import { useViewMode, ViewSwitch } from "@/components/view-switch";
import { TransactionInsight } from "./transaction-insight";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "cn";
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
  FileUpIcon,
  Link2Icon,
  ListTreeIcon,
  Unlink2Icon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Rows3Icon,
  Rows4Icon,
  SearchIcon,
  SplitIcon,
  Trash2Icon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/money";
import { getColorByString } from "@/lib/utils/color";
import type { ListFilter, ListRow, Lookups } from "./transaction.view";
import { useVirtualRows } from "./use-virtual-rows";
import { DeleteConfirm, listBlocked, ListStatus, LoadMore, TransactionFilters, type TransactionsText } from "./transaction-list-parts";
import { ListEmpty } from "./transaction-list-empty";
import { groupByValues, useTransactionList, type DeletePick, type GroupBy, type GroupHeader } from "./use-transaction-list";
import { useDayText } from "@/components/day-text";

// the form loads when the list is on screen, not with the first page (docs/17-PERFORMANCE.md #4)
const TransactionSheet = dynamic(() => import("./transaction-form").then((m) => m.TransactionSheet), { ssr: false });
// the import panel loads when it is opened
const TransactionImportSheet = dynamic(() => import("./transaction-import").then((m) => m.TransactionImportSheet), { ssr: false });

// The transactions table on a computer (R1.5, docs/02-DESIGN.md §3.6, DESIGN.md §5): the search, the
// period and filter chips, Group by and density in the toolbar (audit 011 took the Odoo-style bar back out),
// rows under group headers that fold and show their count and total, transfers and splits collapsed into one line that expands, checkboxes for
// deleting several, density, "Load more". What it does lives in use-transaction-list.ts.

export type { TransactionsText };

type Density = "comfortable" | "compact";
const DENSITY_KEY = "prime.transactions.density";
// List only for now (owner 2026-12-08, audit 011: Graph and Calendar come back once they are fixed)
const viewModes = ["list"] as const;

const features = tableFeatures({ rowExpandingFeature, expandedRowModel: createExpandedRowModel() });
const column = createColumnHelper<typeof features, ListRow>();
type TableRowOf = Row<typeof features, ListRow>;

export function TransactionListDesktop({
  lookups,
  initialFilter,
  lockedAccountAppId,
  text,
  fill = false,
  head,
  aside,
}: {
  lookups: Lookups;
  initialFilter: ListFilter;
  /** On an account's page: the list shows that account only and its filter is hidden. */
  lockedAccountAppId?: string;
  text: TransactionsText;
  /** Fill the page's height: the toolbar stays, only the table scrolls (the Transactions page). */
  fill?: boolean;
  /** Above the list: in its column with `aside`, else across the width. */
  head?: ReactNode;
  /**
   * A side column beside the list (Reconcile, owner 2026-12-06): this content, then the list's search and
   * filters under "Find entries". From lg it runs the full height and scrolls on its own.
   */
  aside?: ReactNode;
}) {
  const writeDay = useDayText();
  const { t, people } = text;
  const list = useTransactionList({ lookups, initialFilter, lockedAccountAppId, text });
  const { selected, selectedRows, allSelected, groupBy } = list;
  const someSelected = selectedRows.length > 0;
  const [density, setDensity] = useState<Density>("comfortable");
  // an account's list keeps its own choice, apart from the Transactions page
  const [view, setView] = useViewMode(lockedAccountAppId ? "account-transactions" : "transactions", viewModes, "list");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(DENSITY_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (saved === "compact" || saved === "comfortable") setDensity(saved);
  }, []);

  /** The rows in its transfer or split: a leg's parent's, else its own. */
  const legCountOf = (row: TableRowOf) =>
    row.depth > 0 ? (row.getParentRow()?.original.legs.length ?? 2) : row.original.legs.length;
  const pick = (row: TableRowOf): DeletePick => ({ row: row.original, legCount: legCountOf(row) });

  /** A transfer or split opens as one form (its leg rows too); a group of another shape opens its legs. */
  function openRow(row: TableRowOf) {
    if (row.original.kind === "group") {
      if (!list.openGroup(row.original.legs)) row.toggleExpanded();
      return;
    }
    const parent = row.depth > 0 ? row.getParentRow() : undefined;
    if (parent && list.openGroup(parent.original.legs)) return;
    list.openEntry(row.original, row.depth > 0 ? legCountOf(row) : 1);
  }

  const columns = column.columns([
    column.display({
      id: "select",
      header: () => (
        <Checkbox
          aria-label={t.select.all}
          checked={allSelected}
          indeterminate={someSelected && !allSelected}
          onCheckedChange={(on) => list.setSelected(on ? new Set(list.rows.map((r) => r.id)) : new Set())}
        />
      ),
      cell: ({ row }) =>
        row.depth === 0 ? (
          <span onClick={(event) => event.stopPropagation()} className="flex">
            <Checkbox
              aria-label={t.select.row}
              checked={selected.has(row.id)}
              onCheckedChange={(on) => list.toggleSelected(row.id, on)}
            />
          </span>
        ) : null,
    }),
    column.display({
      id: "date",
      header: t.columns.date,
      cell: ({ row }) => (row.depth === 0 ? <span className="tabular-nums">{writeDay(row.original.date)}</span> : null),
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
    column.display({ id: "account", header: t.columns.account, cell: ({ row }) => list.accountLine(row.original) }),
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
  /** A grouped field is in the header rows, so its column goes (the category cell stays: it opens the row). */
  const visibleColumns = columns.filter((c) => !(c.id === "date" || c.id === "person" || c.id === "account") || !groupBy.includes(c.id));

  const table = useTable({
    features,
    columns: visibleColumns,
    data: list.rows,
    getRowId: (row) => row.id,
    getSubRows: (row) => row.subRows,
  });

  function categoryCell(tableRow: TableRowOf) {
    const row = tableRow.original;
    const expanded = tableRow.getIsExpanded();
    const isGroup = row.kind === "group";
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
            {!isGroup && list.categoryOf(row) && <CategoryIcon category={list.categoryOf(row)!} />}
            {list.titleOf(row)}
          </span>
          <span className="max-w-full truncate text-xs text-muted-foreground lg:hidden">{list.secondLineOf(row)}</span>
        </button>
      </div>
    );
  }

  /** The ⋯ menu of a row: details (or the linked entries of a group), duplicate, delete. */
  function rowMenu(tableRow: TableRowOf) {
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
              <>
                {list.canEditGroup(row.legs) && (
                  <DropdownMenuItem onClick={() => openRow(tableRow)}>
                    <PencilIcon /> {t.actions.details}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => tableRow.toggleExpanded()}>
                  <ListTreeIcon /> {tableRow.getIsExpanded() ? t.actions.hideLegs : t.actions.showLegs}
                </DropdownMenuItem>
                {!row.legs.some((leg) => leg.sourceType != null) && (
                  <DropdownMenuItem disabled={list.linking} onClick={() => list.unlinkLegs(row.legs)}>
                    <Unlink2Icon /> {t.actions.unlink}
                  </DropdownMenuItem>
                )}
              </>
            ) : (
              <DropdownMenuItem onClick={() => openRow(tableRow)}>
                <PencilIcon /> {t.actions.details}
              </DropdownMenuItem>
            )}
            {canCopy && (
              <DropdownMenuItem onClick={() => list.setTarget({ kind: "copy", entry: row.entry })}>
                <CopyIcon /> {t.actions.duplicate}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => list.askDelete([pick(tableRow)])}>
              <Trash2Icon /> {t.actions.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    );
  }

  const cellPadding = density === "compact" ? "py-1.5" : "py-3";
  const tableRows = table.getRowModel().rows;

  // windowed (owner 2026-12-05): a day header and a row are items of their own, so each is measured
  const flat: ({ key: string; header: GroupHeader } | { key: string; row: TableRowOf })[] = [];
  for (const row of tableRows) {
    if (row.depth === 0) for (const header of list.headerBefore.get(row.id) ?? []) if (!header.hidden) flat.push({ key: `h:${header.path}`, header });
    // a folded group keeps its rows in the data and leaves them out here
    const top = row.depth === 0 ? row.id : row.getParentRow()?.id;
    if (top && list.hiddenRows.has(top)) continue;
    flat.push({ key: row.id, row });
  }
  const rowHeight = density === "compact" ? 41 : 49;
  const { items: virtualItems, before, after, measure, anchor, box } = useVirtualRows<HTMLTableSectionElement>({
    count: flat.length,
    getKey: (index) => flat[index].key,
    estimate: (index) => ("header" in flat[index] ? 36 : rowHeight),
    list,
    inBox: fill,
  });

  const search = (
    <div className="relative w-full sm:max-w-xs">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={list.search}
        onChange={(e) => list.setSearch(e.target.value)}
        placeholder={t.filters.search}
        aria-label={t.filters.search}
        className="pl-9"
      />
    </div>
  );
  const filters = (
    <TransactionFilters
      list={list}
      lookups={lookups}
      lockedAccountAppId={lockedAccountAppId}
      text={text}
      // the period, then the chips, wrapping
      className="flex flex-wrap items-start gap-2"
    />
  );

  const listColumn = (
    <div
      data-ux={aside || head ? undefined : "desktop"}
      className={cn("flex flex-col gap-4", fill && "min-h-0 flex-1 *:shrink-0", aside && "lg:col-start-1 lg:row-start-2")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {search}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* each toggle group has a visible label (owner, 2026-12-05) */}
          <div className="flex items-center gap-2">
            <span id="tx-group-by" className="text-sm text-muted-foreground">
              {t.groupBy.label}
            </span>
            <ToggleGroup
              value={[groupBy[0] ?? "date"]}
              onValueChange={(value: string[]) => {
                const next = value[0] as GroupBy | undefined;
                if (next) list.setGroupBy(next);
              }}
              aria-labelledby="tx-group-by"
              variant="outline"
            >
              {groupByValues.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {t.groupBy[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex items-center gap-2">
            <span id="tx-density" className="text-sm text-muted-foreground">
              {t.density.label}
            </span>
            <ToggleGroup
              value={[density]}
              onValueChange={(value: string[]) => {
                const next = value[0] as Density | undefined;
                if (!next) return;
                setDensity(next);
                localStorage.setItem(DENSITY_KEY, next);
              }}
              aria-labelledby="tx-density"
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
          </div>
          {viewModes.length > 1 && <ViewSwitch modes={viewModes} value={view} onChange={setView} text={text.views} />}
          {!aside && !head && (
            <Button variant="outline" onClick={() => setImporting(true)}>
              <FileUpIcon /> {t.import.open}
            </Button>
          )}
          <Button onClick={list.newEntry}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
      </div>

      {filters}

      {view === "list" && someSelected && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 text-sm">
          <span role="status" className="font-medium">
            {t.selected.replace("{count}", String(selectedRows.length))}
          </span>
          {/* rows entered one by one that make one transfer or split (owner 2026-12-05) */}
          {list.canLink(selectedRows) && (
            <Button variant="outline" size="sm" disabled={list.linking} onClick={() => list.linkAsOne(selectedRows)}>
              <Link2Icon /> {t.linkSelected}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={() => list.askDelete(tableRows.filter((r) => r.depth === 0 && selected.has(r.id) && !list.pending.includes(r.original.entry.appId)).map(pick))}
          >
            <Trash2Icon /> {t.deleteSelected}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => list.setSelected(new Set())}>
            {t.clearSelection}
          </Button>
        </div>
      )}

      {view !== "list" ? (
        <TransactionInsight
          view={view}
          filter={list.filter}
          lookups={lookups}
          text={text}
          onPickDay={(day) => {
            list.setFilter({ ...list.filter, period: { from: day, to: day } });
            setView("list");
          }}
        />
      ) : listBlocked(list) ? (
        <ListStatus list={list} text={text} table />
      ) : tableRows.length === 0 ? (
        <ListEmpty list={list} text={text} />
      ) : (
        // fill: the card is the one scroll area (both ways), so the table's own sideways scroller is turned
        // off and the column headings stick to the card's top
        <div
          ref={fill ? box : undefined}
          className={cn(
            "rounded-xl border",
            fill && "min-h-0 flex-1 shrink! overflow-auto overscroll-contain **:data-[slot=table-container]:overflow-visible",
          )}
        >
          {/* table-fixed: the columns keep their width while rows come and go */}
          <Table className="table-fixed">
            <TableHeader className={cn(fill && "sticky top-0 z-10 bg-background shadow-[inset_0_-1px_0_var(--border)]")}>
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
            <TableBody ref={anchor}>
              {before > 0 && <tr aria-hidden style={{ height: before }} />}
              {virtualItems.map((item) => {
                const entry = flat[item.index];
                if ("header" in entry) {
                  const { header } = entry;
                  return (
                    <TableRow key={entry.key} ref={measure} data-index={item.index} className="bg-muted/50 hover:bg-muted/60">
                      <TableHead colSpan={visibleColumns.length} scope="colgroup" className="h-9 p-0 text-xs font-medium text-muted-foreground">
                        <button
                          type="button"
                          aria-expanded={header.open}
                          onClick={() => list.toggleFolded(header.path)}
                          className={cn(
                            "flex h-9 w-full items-center gap-2 pr-[calc(3rem+0.5rem)] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                            header.level > 0 ? "pl-8" : "pl-2",
                          )}
                        >
                          <ChevronRightIcon aria-hidden className={cn("size-4 shrink-0 transition-transform", header.open && "rotate-90")} />
                          <span className={cn("truncate", header.level === 0 && "text-foreground")}>{header.label}</span>
                          <span className="shrink-0 font-normal tabular-nums">
                            ({header.count === 1 ? t.search.oneEntry : t.search.entries.replace("{count}", String(header.count))})
                          </span>
                          <span className="flex shrink-0 items-baseline gap-1 border-l pl-2 font-normal">
                            {t.search.total}
                            <Money amount={header.total} currency="IDR" format={lookups.format} tone={header.total < 0 ? "expense" : "income"} signed />
                          </span>
                        </button>
                      </TableHead>
                    </TableRow>
                  );
                }
                const { row } = entry;
                const lit = row.original.legs.some((leg) => list.highlight.includes(leg.appId));
                const busy = list.pending.includes(row.original.entry.appId);
                return (
                  <TableRow
                    key={entry.key}
                    ref={measure}
                    data-index={item.index}
                    // a picked row stands out (UX-R11)
                    data-state={selected.has(row.id) ? "selected" : undefined}
                    onClick={() => openRow(row)}
                    // being saved: dimmed, and nothing in it can be clicked or focused until the server answers
                    aria-busy={busy || undefined}
                    inert={busy}
                    className={`transition-colors duration-1000 ${lit ? "bg-highlight" : ""} ${busy ? "opacity-50" : "cursor-pointer"}`}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id} className={`${cellPadding} ${columnClass(cell.column.id)} whitespace-normal`}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              {after > 0 && <tr aria-hidden style={{ height: after }} />}
            </TableBody>
          </Table>
          {/* fill: Load more sits at the end of the scroll, under the last row */}
          {fill && (
            <div className="flex justify-center p-3 empty:hidden">
              <LoadMore list={list} text={text} />
            </div>
          )}
        </div>
      )}

      {view === "list" && !(fill && tableRows.length > 0 && !listBlocked(list)) && <LoadMore list={list} text={text} />}
      <DeleteConfirm list={list} text={text} />
      <TransactionSheet
        target={list.target}
        onClose={() => list.setTarget(null)}
        onSaved={list.saved}
        onBackground={list.saveInBackground}
        lookups={lookups}
        text={text}
      />
      {importing && (
        <TransactionImportSheet open onClose={() => setImporting(false)} onImported={list.saved} lookups={lookups} text={text} />
      )}
    </div>
  );

  if (!aside && !head) return listColumn;
  // a head without a side column (Reconcile, audit 011): the head, then the list, which fills what is left
  if (!aside)
    return (
      <div data-ux="desktop" className={cn("flex flex-col gap-4", fill && "min-h-0 flex-1")}>
        <div className="flex shrink-0 flex-col gap-4">{head}</div>
        {listColumn}
      </div>
    );
  // list | side column; narrower than lg, one column: head, side, list
  return (
    <div
      data-ux="desktop"
      className={cn(
        "grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-6",
        fill && "lg:min-h-0 lg:flex-1",
      )}
    >
      <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">{head}</div>
      {/* the cards keep their height (shrink-0): the column scrolls instead of cutting them */}
      <aside className="flex flex-col gap-4 *:shrink-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto">
        {aside}
      </aside>
      {listColumn}
    </div>
  );
}

/**
 * Column widths and visibility. Description and account have their own columns from `lg` up; in a
 * narrow desktop window they sit under the category in one two-line cell (owner preference 2026-12-05).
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
    case "amount":
      return "w-40";
    default:
      return "";
  }
}
