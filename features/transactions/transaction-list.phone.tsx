"use client";

import { CategoryIcon } from "@/features/categories/client";
import { useViewMode, ViewSwitch } from "@/components/view-switch";
import { TransactionInsight } from "./transaction-insight";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRightIcon,
  ChevronRightIcon,
  CopyIcon,
  MoreVerticalIcon,
  PlusIcon,
  PencilIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SplitIcon,
  Unlink2Icon,
  Trash2Icon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FormSheetContent } from "@/components/device";
import { Money } from "@/components/money";
import { getColorByString } from "@/lib/utils/color";
import { cn } from "cn";
import type { ListFilter, ListRow, Lookups } from "./transaction.view";
import { DeleteConfirm, listBlocked, ListStatus, LoadMore, TransactionFilters, type TransactionsText } from "./transaction-list-parts";
import { ListEmpty } from "./transaction-list-empty";
import { useVirtualRows } from "./use-virtual-rows";
import { groupByValues, useTransactionList, type GroupBy, type GroupHeader } from "./use-transaction-list";

// the form loads when the list is on screen, not with the first page (docs/17-PERFORMANCE.md #4)
const TransactionSheet = dynamic(() => import("./transaction-form").then((m) => m.TransactionSheet), { ssr: false });
// List only for now (owner 2026-12-08, audit 011: Graph and Calendar come back once they are fixed)
const viewModes = ["list"] as const;

// The transactions list on a phone or tablet (R1.5, DESIGN.md §5): search, Filters and Add in one row
// within thumb reach; the filters and Group by open in a bottom sheet (audit 011 took the Odoo-style bar
// back out). Once that row scrolls away, Add floats above the tab bar (owner 2026-12-08). Each group of the
// last level (a day, by default) is a card (owner 2026-12-08) whose header folds it and shows its count and
// total; a first level above it is a plain label. Rows are two lines; a transfer or split opens to show its legs. A tap opens the
// form; the ⋮ button has Duplicate and Delete. What it does lives in use-transaction-list.ts.

export function TransactionListPhone({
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
  const { t } = text;
  const list = useTransactionList({ lookups, initialFilter, lockedAccountAppId, text });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useViewMode(lockedAccountAppId ? "account-transactions" : "transactions", viewModes, "list");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  // the floating Add shows while the row with Add is out of the window
  const toolbar = useRef<HTMLDivElement>(null);
  const [toolbarGone, setToolbarGone] = useState(false);
  useEffect(() => {
    const node = toolbar.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setToolbarGone(!entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // windowed with the page's scroll (owner 2026-12-05): a day header, a row and an open group's leg are
  // items of their own; the next page loads near the end
  type Item =
    | { key: string; kind: "header"; header: GroupHeader; card: boolean }
    | { key: string; kind: "row"; row: ListRow; frame?: string }
    | { key: string; kind: "leg"; row: ListRow; parent: ListRow; frame?: string };
  const flat: Item[] = [];
  const deepest = list.groupBy.length - 1;
  for (const row of list.rows) {
    for (const header of list.headerBefore.get(row.id) ?? [])
      if (!header.hidden) flat.push({ key: `h:${header.path}`, kind: "header", header, card: header.level === deepest });
    if (list.hiddenRows.has(row.id)) continue;
    flat.push({ key: row.id, kind: "row", row });
    if (expanded.has(row.id)) for (const leg of row.subRows ?? []) flat.push({ key: leg.id, kind: "leg", row: leg, parent: row });
  }
  // the card's sides run down its rows: the first after no header opens it, the last before a header closes it
  flat.forEach((item, i) => {
    if (item.kind === "header") return;
    const prev = flat[i - 1];
    const next = flat[i + 1];
    item.frame = cn(
      "border-x bg-card",
      prev && prev.kind !== "header" && "border-t border-t-border/60",
      (!prev || (prev.kind === "header" && !prev.card)) && "mt-3 rounded-t-xl border-t",
      (!next || next.kind === "header") && "rounded-b-xl border-b",
    );
  });
  const { items: virtualItems, before, after, measure, anchor } = useVirtualRows<HTMLUListElement>({
    count: flat.length,
    getKey: (index) => flat[index].key,
    estimate: (index) => (flat[index].kind === "header" ? 56 : 57),
    list,
  });

  const filtersLabel = list.filterCount > 0 ? `${t.filters.open} (${list.filterCount})` : t.filters.open;

  return (
    <div data-ux="phone" className="flex flex-col gap-3">
      <div ref={toolbar} className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder={t.filters.search}
            aria-label={t.filters.search}
            className="h-11 pl-9"
          />
        </div>
        <Button variant="outline" className="relative size-11" aria-label={filtersLabel} onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontalIcon />
          {list.filterCount > 0 && (
            <span
              aria-hidden
              className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground tabular-nums"
            >
              {list.filterCount}
            </span>
          )}
        </Button>
        <Button className="size-11" aria-label={t.add} onClick={list.newEntry}>
          <PlusIcon />
        </Button>
      </div>
      {viewModes.length > 1 && <ViewSwitch modes={viewModes} value={view} onChange={setView} text={text.views} className="self-end" />}
      {toolbarGone && (
        <Button
          aria-label={t.add}
          onClick={list.newEntry}
          className="fixed right-4 bottom-[calc(var(--bottom-bar,0px)+1rem)] z-30 size-14 rounded-full shadow-lg [&_svg:not([class*='size-'])]:size-6"
        >
          <PlusIcon />
        </Button>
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
        <ListStatus list={list} text={text} />
      ) : list.rows.length === 0 ? (
        <ListEmpty list={list} text={text} />
      ) : (
        <ul ref={anchor} className="flex flex-col">
          {before > 0 && <li aria-hidden style={{ height: before }} />}
          {virtualItems.map((item) => {
            const entry = flat[item.index];
            const at = { measure: measure, index: item.index };
            if (entry.kind === "header") {
              const { header, card } = entry;
              const next = flat[item.index + 1];
              const alone = !next || next.kind === "header";
              return (
                <li
                  key={entry.key}
                  ref={measure}
                  data-index={item.index}
                  className={cn(
                    card ? cn("mt-3 border-x border-t bg-card", alone ? "rounded-xl border-b" : "rounded-t-xl") : "pt-4",
                    item.index === 0 && "mt-0 pt-0",
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={header.open}
                    onClick={() => list.toggleFolded(header.path)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      card ? "text-sm font-medium" : "px-1 text-sm font-semibold",
                    )}
                  >
                    <ChevronRightIcon aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", header.open && "rotate-90")} />
                    <span className="flex min-w-0 flex-col py-1">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span className="min-w-0 truncate">{header.label}</span>
                        <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">{header.count}</span>
                      </span>
                      <span className="flex items-baseline gap-1 text-xs font-normal text-muted-foreground">
                        {t.search.total}
                        <Money amount={header.total} currency="IDR" format={lookups.format} tone={header.total < 0 ? "expense" : "income"} signed />
                      </span>
                    </span>
                  </button>
                </li>
              );
            }
            if (entry.kind === "leg") {
              const { row: leg, parent } = entry;
              return (
                <PhoneRow
                  key={entry.key}
                  {...at}
                  frame={entry.frame}
                  row={leg}
                  leg
                  lit={list.highlight.includes(leg.entry.appId)}
                  onOpen={() => list.openGroup(parent.legs) || list.openEntry(leg, parent.legs.length)}
                  onDelete={() => list.askDelete([{ row: leg, legCount: parent.legs.length }])}
                  list={list}
                  lookups={lookups}
                  text={text}
                />
              );
            }
            const { row } = entry;
            return (
              <PhoneRow
                key={entry.key}
                {...at}
                frame={entry.frame}
                row={row}
                open={expanded.has(row.id)}
                lit={row.legs.some((leg) => list.highlight.includes(leg.appId))}
                onOpen={() => (row.kind === "group" ? toggle(row.id) : list.openEntry(row, 1))}
                onCopy={() => list.setTarget({ kind: "copy", entry: row.entry })}
                onDetails={row.kind === "group" && list.canEditGroup(row.legs) ? () => list.openGroup(row.legs) : undefined}
                onUnlink={
                  row.kind === "group" && !row.legs.some((leg) => leg.sourceType != null) ? () => list.unlinkLegs(row.legs) : undefined
                }
                onDelete={() => list.askDelete([{ row, legCount: row.legs.length }])}
                list={list}
                lookups={lookups}
                text={text}
              />
            );
          })}
          {after > 0 && <li aria-hidden style={{ height: after }} />}
        </ul>
      )}

      {view === "list" && <LoadMore list={list} text={text} />}

      <DeleteConfirm list={list} text={text} />
      <TransactionSheet
        target={list.target}
        onClose={() => list.setTarget(null)}
        onSaved={list.saved}
        onBackground={list.saveInBackground}
        lookups={lookups}
        text={text}
      />
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <FormSheetContent>
          <SheetHeader>
            <SheetTitle>{t.filters.open}</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t.groupBy.label}</span>
              <ToggleGroup
                value={[list.groupBy[0] ?? "date"]}
                onValueChange={(value: string[]) => {
                  const next = value[0] as GroupBy | undefined;
                  if (next) list.setGroupBy(next);
                }}
                aria-label={t.groupBy.label}
                variant="outline"
                className="w-full"
              >
                {groupByValues.map((value) => (
                  <ToggleGroupItem key={value} value={value} className="h-11 flex-1">
                    {t.groupBy[value]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <TransactionFilters list={list} lookups={lookups} lockedAccountAppId={lockedAccountAppId} text={text} className="flex flex-col gap-3" />
          </div>
          <SheetFooter className="flex-row justify-between">
            <Button variant="ghost" disabled={!list.isFiltered && list.filterCount === 0} onClick={list.clearFilters}>
              {t.clearFilters}
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>{t.filters.done}</Button>
          </SheetFooter>
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

function PhoneRow({
  measure,
  index,
  frame,
  row,
  leg,
  open,
  lit,
  onOpen,
  onCopy,
  onDetails,
  onUnlink,
  onDelete,
  list,
  lookups,
  text,
}: {
  /** The window's measuring ref and this item's place in it. */
  measure: (node: HTMLElement | null) => void;
  index: number;
  /** Its piece of the group's card (sides, top or bottom). */
  frame?: string;
  row: ListRow;
  leg?: boolean;
  open?: boolean;
  lit: boolean;
  onOpen: () => void;
  onCopy?: () => void;
  /** A transfer or split: open it whole in the form (a tap on the row shows its entries). */
  onDetails?: () => void;
  /** A group: its entries stand alone again. */
  onUnlink?: () => void;
  onDelete: () => void;
  list: ReturnType<typeof useTransactionList>;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t, people } = text;
  const isGroup = row.kind === "group";
  const person = people[row.entry.person];
  const canCopy = row.kind === "single" && row.entry.sourceType == null && onCopy;
  /** Being saved: dimmed, and nothing in it can be tapped until the server answers. */
  const busy = list.pending.includes(row.entry.appId);
  return (
    <li
      ref={measure}
      data-index={index}
      aria-busy={busy || undefined}
      inert={busy}
      className={cn("flex items-center gap-1 px-2 transition-colors duration-1000", frame, lit && "bg-highlight", leg && "pl-10", busy && "opacity-50")}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={isGroup ? open : undefined}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-2 text-left outline-none active:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isGroup ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-4">
            {row.tone === "transfer" ? <ArrowLeftRightIcon /> : <SplitIcon />}
          </span>
        ) : (
          <Avatar size="sm" aria-hidden>
            <AvatarFallback style={getColorByString(person).style}>{person.slice(0, 1)}</AvatarFallback>
          </Avatar>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 truncate text-sm font-medium">
            {!isGroup && list.categoryOf(row) && <CategoryIcon category={list.categoryOf(row)!}/>}
            {list.titleOf(row)}
            {isGroup && <ChevronRightIcon className={`size-4 shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />}
          </span>
          <span className="truncate text-xs text-muted-foreground">{list.secondLineOf(row)}</span>
        </span>
        {row.amount ? (
          <Money
            amount={row.amount.value}
            currency={row.amount.currency}
            format={lookups.format}
            tone={row.tone}
            signed
            className="shrink-0 text-sm"
          />
        ) : (
          <span className="text-muted-foreground">·</span>
        )}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t.actions.menu} className="size-11 shrink-0" />}>
          <MoreVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onDetails && (
            <>
              <DropdownMenuItem onClick={onDetails}>
                <PencilIcon /> {t.actions.details}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {onUnlink && (
            <>
              <DropdownMenuItem disabled={list.linking} onClick={onUnlink}>
                <Unlink2Icon /> {t.actions.unlink}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {canCopy && (
            <>
              <DropdownMenuItem onClick={onCopy}>
                <CopyIcon /> {t.actions.duplicate}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2Icon /> {t.actions.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
