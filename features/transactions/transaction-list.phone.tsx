"use client";

import { Fragment, useState } from "react";
import {
  ArrowLeftRightIcon,
  ChevronRightIcon,
  CopyIcon,
  MoreVerticalIcon,
  PlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  PencilIcon,
  SplitIcon,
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
import type { ListFilter, ListRow, Lookups } from "./transaction.view";
import { TransactionSheet } from "./transaction-form";
import { DeleteConfirm, listBlocked, ListStatus, LoadMore, TransactionFilters, type TransactionsText } from "./transaction-list-parts";
import { ListEmpty } from "./transaction-list-empty";
import { groupByValues, useTransactionList, type GroupBy } from "./use-transaction-list";

// The transactions list on a phone or tablet (R1.5, DESIGN.md §5): search, Filters and Add in one row
// within thumb reach; the filters open in a bottom sheet, so the list starts at the top of the screen.
// Rows are two lines under day headers; a transfer or split opens to show its legs. A tap opens the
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
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filtersLabel = list.filterCount > 0 ? `${t.filters.open} (${list.filterCount})` : t.filters.open;

  return (
    <div data-ux="phone" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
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
        <Button
          variant="outline"
          className="relative size-11"
          aria-label={filtersLabel}
          onClick={() => setFiltersOpen(true)}
        >
          <SlidersHorizontalIcon />
          {list.filterCount > 0 && (
            <span
              aria-hidden
              className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground tabular-nums"
            >
              {list.filterCount}
            </span>
          )}
        </Button>
        <Button className="size-11" aria-label={t.add} onClick={list.newEntry}>
          <PlusIcon />
        </Button>
      </div>

      {listBlocked(list) ? (
        <ListStatus list={list} text={text} />
      ) : list.rows.length === 0 ? (
        <ListEmpty list={list} text={text} />
      ) : (
        <ul className="flex flex-col">
          {list.rows.map((row) => {
            const header = list.headerBefore.get(row.id);
            const open = expanded.has(row.id);
            return (
              <Fragment key={row.id}>
                {header && (
                  <li className="px-1 pt-4 pb-1.5 text-xs font-medium text-muted-foreground first:pt-0" role="presentation">
                    {header}
                  </li>
                )}
                <PhoneRow
                  row={row}
                  open={open}
                  lit={row.legs.some((leg) => list.highlight.includes(leg.appId))}
                  onOpen={() => (row.kind === "group" ? toggle(row.id) : list.openEntry(row, 1))}
                  onCopy={() => list.setTarget({ kind: "copy", entry: row.entry })}
                  onDetails={row.kind === "group" && list.canEditGroup(row.legs) ? () => list.openGroup(row.legs) : undefined}
                  onDelete={() => list.askDelete([{ row, legCount: row.legs.length }])}
                  list={list}
                  lookups={lookups}
                  text={text}
                />
                {open &&
                  row.subRows?.map((leg) => (
                    <PhoneRow
                      key={leg.id}
                      row={leg}
                      leg
                      lit={list.highlight.includes(leg.entry.appId)}
                      onOpen={() => list.openGroup(row.legs) || list.openEntry(leg, row.legs.length)}
                      onDelete={() => list.askDelete([{ row: leg, legCount: row.legs.length }])}
                      list={list}
                      lookups={lookups}
                      text={text}
                    />
                  ))}
              </Fragment>
            );
          })}
        </ul>
      )}

      <LoadMore list={list} text={text} />

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <FormSheetContent>
          <SheetHeader>
            <SheetTitle>{t.filters.open}</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t.groupBy.label}</span>
              <ToggleGroup
                value={[list.groupBy]}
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
            <TransactionFilters
              list={list}
              lookups={lookups}
              lockedAccountAppId={lockedAccountAppId}
              text={text}
              className="grid gap-2 sm:grid-cols-2"
            />
          </div>
          <SheetFooter className="flex-row justify-between">
            <Button variant="ghost" disabled={!list.isFiltered && list.filterCount === 0} onClick={list.clearFilters}>
              {t.clearFilters}
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>{t.filters.done}</Button>
          </SheetFooter>
        </FormSheetContent>
      </Sheet>

      <DeleteConfirm list={list} text={text} />
      <TransactionSheet
        target={list.target}
        onClose={() => list.setTarget(null)}
        onSaved={list.saved}
        lookups={lookups}
        text={text}
      />
    </div>
  );
}

function PhoneRow({
  row,
  leg,
  open,
  lit,
  onOpen,
  onCopy,
  onDetails,
  onDelete,
  list,
  lookups,
  text,
}: {
  row: ListRow;
  leg?: boolean;
  open?: boolean;
  lit: boolean;
  onOpen: () => void;
  onCopy?: () => void;
  /** A transfer or split: open it whole in the form (a tap on the row shows its entries). */
  onDetails?: () => void;
  onDelete: () => void;
  list: ReturnType<typeof useTransactionList>;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t, people } = text;
  const isGroup = row.kind === "group";
  const person = people[row.entry.person];
  const canCopy = row.kind === "single" && row.entry.sourceType == null && onCopy;
  return (
    <li
      className={`flex items-center gap-1 rounded-xl transition-colors duration-1000 ${lit ? "bg-highlight" : ""} ${leg ? "pl-8" : ""}`}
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
          <span className="flex items-center gap-1 truncate text-sm font-medium">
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
