"use client";

import { useState } from "react";
import { CheckIcon, ChevronDownIcon, DownloadIcon, EllipsisIcon, FileUpIcon, FilterIcon, LayersIcon, SearchIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { FormSheetContent } from "@/components/device";
import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Lookups } from "./transaction.view";
import { TransactionFilters, type TransactionsText } from "./transaction-list-parts";
import { groupByValues, type GroupBy, type TransactionListState } from "./use-transaction-list";

// The transactions search bar, Odoo-style (owner 2026-12-08, DESIGN.md §5): one box holds the text and,
// as facets, the narrowing filters and the grouping, each taken away with its ×, or with Backspace in an
// empty box (the last facet first). The toggle at its end opens the search panel: Filters (the period and
// the filter chips) beside Group by (up to two levels, the order picked); a popover on a computer, a
// bottom sheet on a phone.

export function TransactionSearch({
  list,
  lookups,
  lockedAccountAppId,
  text,
  phone = false,
  className,
}: {
  list: TransactionListState;
  lookups: Lookups;
  lockedAccountAppId?: string;
  text: TransactionsText;
  phone?: boolean;
  className?: string;
}) {
  const { t } = text;
  const s = t.search;
  const [open, setOpen] = useState(false);
  const filtersFacet = list.narrowing === 1 ? s.oneFilter : s.filtersFacet.replace("{count}", String(list.narrowing));
  const groupFacet = list.groupBy.map((g) => t.groupBy[g]).join(" › ");

  function removeLast() {
    if (list.groupBy.length > 0) list.setGroupBy(list.groupBy.slice(0, -1));
    else if (list.narrowing > 0) list.clearNarrowing();
  }

  const toggle = (
    <span className="flex items-center gap-1">
      {list.filterCount > 0 && (
        <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground tabular-nums">
          {list.filterCount}
        </span>
      )}
      <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
    </span>
  );
  const toggleClass =
    "flex min-h-9 shrink-0 items-center rounded-md px-2 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11 max-md:min-w-11 max-md:justify-center";
  const toggleLabel = list.filterCount > 0 ? `${s.panel} (${list.filterCount})` : s.panel;

  const panel = (
    <div className={cn("grid gap-6", !phone && "md:grid-cols-[minmax(0,1fr)_13rem]")}>
      <section aria-labelledby="tx-panel-filters" className="flex min-w-0 flex-col gap-3">
        <h3 id="tx-panel-filters" className="flex items-center gap-2 text-sm font-medium">
          <FilterIcon aria-hidden className="size-4 text-muted-foreground" />
          {s.filters}
        </h3>
        <TransactionFilters list={list} lookups={lookups} lockedAccountAppId={lockedAccountAppId} text={text} className="flex flex-col items-start gap-3" />
      </section>
      <section aria-labelledby="tx-panel-group" className="flex flex-col gap-2">
        <div className="flex items-center gap-0.5">
          <h3 id="tx-panel-group" className="flex items-center gap-2 text-sm font-medium">
            <LayersIcon aria-hidden className="size-4 text-muted-foreground" />
            {t.groupBy.label}
          </h3>
          <InfoTip label={text.common.aboutTip.replace("{title}", t.groupBy.label)}>{t.groupBy.max}</InfoTip>
        </div>
        <ul className="flex flex-col">
          {groupByValues.map((field: GroupBy) => {
            const level = list.groupBy.indexOf(field);
            return (
              <li key={field}>
                <button
                  type="button"
                  aria-pressed={level >= 0}
                  onClick={() => list.toggleGroupBy(field)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:min-h-9"
                >
                  <CheckIcon aria-hidden className={cn("size-4 text-primary", level < 0 && "invisible")} />
                  <span className="flex-1">{t.groupBy[field]}</span>
                  {level >= 0 && list.groupBy.length > 1 && (
                    <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-secondary text-xs tabular-nums">
                      {level + 1}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );

  return (
    <div
      className={cn(
        "flex min-h-11 w-full min-w-0 items-center gap-1 rounded-lg border bg-background md:flex-wrap py-1 pr-1 pl-3 focus-within:ring-2 focus-within:ring-ring md:min-h-9",
        className,
      )}
    >
      <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      {list.narrowing > 0 && (
        <Facet icon={<FilterIcon />} label={filtersFacet} removeLabel={s.remove.replace("{name}", filtersFacet)} onRemove={list.clearNarrowing} />
      )}
      {list.groupBy.length > 0 && (
        <Facet icon={<LayersIcon />} label={groupFacet} removeLabel={s.remove.replace("{name}", groupFacet)} onRemove={() => list.setGroupBy([])} />
      )}
      <input
        type="search"
        value={list.search}
        onChange={(e) => list.setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Backspace" && list.search === "") removeLast();
        }}
        placeholder={t.filters.search}
        aria-label={t.filters.search}
        className="h-8 w-0 min-w-12 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
      {phone ? (
        <>
          <button type="button" aria-label={toggleLabel} aria-haspopup="dialog" onClick={() => setOpen(true)} className={toggleClass}>
            {toggle}
          </button>
          <Sheet open={open} onOpenChange={setOpen}>
            <FormSheetContent>
              <SheetHeader>
                <SheetTitle>{s.panel}</SheetTitle>
              </SheetHeader>
              <div className="px-4">{panel}</div>
              <SheetFooter className="flex-row justify-between">
                <Button variant="ghost" disabled={!list.isFiltered && list.filterCount === 0} onClick={list.clearFilters}>
                  {t.clearFilters}
                </Button>
                <Button onClick={() => setOpen(false)}>{t.filters.done}</Button>
              </SheetFooter>
            </FormSheetContent>
          </Sheet>
        </>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger aria-label={toggleLabel} className={toggleClass}>
            {toggle}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(44rem,calc(100vw-2rem))] gap-4">
            {panel}
            <div className="flex justify-end border-t pt-3">
              <Button variant="ghost" size="sm" disabled={!list.isFiltered && list.filterCount === 0} onClick={list.clearFilters}>
                {t.clearFilters}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function Facet({ icon, label, removeLabel, onRemove }: { icon: React.ReactNode; label: string; removeLabel: string; onRemove: () => void }) {
  return (
    <span className="flex h-7 max-w-[60%] min-w-0 shrink-0 items-center gap-1 rounded-md bg-secondary pl-2 text-sm text-secondary-foreground [&>svg]:size-3.5 [&>svg]:shrink-0">
      {icon}
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="flex size-7 shrink-0 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <XIcon aria-hidden className="size-3.5" />
      </button>
    </span>
  );
}

/** Import and Export in one menu beside Add (owner 2026-12-08); Export shows as coming until it is built (R-26). */
export function ListActions({ onImport, text, iconOnly = false }: { onImport: () => void; text: TransactionsText; iconOnly?: boolean }) {
  const { t } = text;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" size={iconOnly ? "icon" : "default"} aria-label={iconOnly ? t.listActions.menu : undefined} className={iconOnly ? "size-11" : undefined} />}
      >
        <EllipsisIcon />
        {!iconOnly && t.listActions.menu}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onImport}>
          <FileUpIcon /> {t.import.open}
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <DownloadIcon /> {t.listActions.export}
          <span className="ml-auto pl-3 text-xs text-muted-foreground">{t.listActions.soon}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
