"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { TransactionType } from "@/lib/domain";
import { CategoryIcon, IconByName } from "./category-icon";
import { categoryIconKeys, defaultCategoryIcon, searchIcons } from "./category.icons";

// Picks a category's icon (owner, 2026-12-10): any of lucide's icons, found by searching like lucide's own
// site. Before a search it suggests the household set; a search runs over every lucide name plus the words
// people type for them, English or Indonesian (category.icons.ts). "Use the default" clears the choice, so
// the icon follows the name. An icon's accessible name is its lucide name.

export interface IconPickerText {
  dialog: string;
  useDefault: string;
  isDefault: string;
  search: string;
  suggested: string;
  results: string;
  none: string;
}

const iconLabel = (name: string) => name.replaceAll("-", " ");

/** lucide's list of every icon name, fetched once when the picker first searches. */
let allNames: Promise<readonly string[]> | null = null;
const loadNames = () => (allNames ??= import("lucide-react/dynamic").then((m) => m.iconNames as readonly string[]));

export function CategoryIconPicker({
  id,
  value,
  onChange,
  name,
  type,
  text,
}: {
  id: string;
  value: string | null;
  onChange: (value: string | null) => void;
  /** The name and type in the form: the default follows them. */
  name: string;
  type: TransactionType;
  text: IconPickerText;
}) {
  const searchId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [names, setNames] = useState<readonly string[] | null>(null);
  const shown = value ?? defaultCategoryIcon(name, type);

  // the full list loads when the picker opens, not with the form
  useEffect(() => {
    if (!open || names) return;
    let live = true;
    void loadNames().then((list) => live && setNames(list));
    return () => {
      live = false;
    };
  }, [open, names]);

  const searching = query.trim().length > 0;
  const found = useMemo(() => (searching && names ? searchIcons(query, names) : []), [searching, query, names]);
  const list: readonly string[] = searching ? found : categoryIconKeys;

  function openChange(next: boolean) {
    if (next) setQuery("");
    setOpen(next);
  }
  function pick(next: string | null) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger
        id={id}
        className="flex h-9 w-fit cursor-pointer pointer-coarse:h-11 items-center gap-2 rounded-lg border border-field bg-input/30 px-3 text-sm outline-none hover:bg-input/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <CategoryIcon category={{ name, type, icon: shown }} />
        <span>{iconLabel(shown)}</span>
        {value === null && <span className="text-muted-foreground">· {text.isDefault}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={text.dialog} className="w-[min(22rem,calc(100vw-2rem))] gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={searchId} className="text-xs font-medium">
            {text.search}
          </label>
          <div className="relative">
            <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
              className="h-9 w-full rounded-lg pointer-coarse:h-11 border border-field bg-input/30 pr-3 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {searching ? (names ? text.results.replace("{count}", String(found.length)) : "…") : text.suggested}
        </p>
        {searching && names && found.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{text.none.replace("{query}", query.trim())}</p>
        ) : (
          <div role="radiogroup" aria-label={text.dialog} className="grid max-h-64 grid-cols-7 gap-1 overflow-y-auto p-0.5">
            {list.map((key) => {
              const on = key === shown;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={iconLabel(key)}
                  title={iconLabel(key)}
                  onClick={() => pick(key)}
                  className={cn(
                    "flex aspect-square cursor-pointer items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:bg-accent/70 [&_svg]:size-5",
                    on && "bg-accent ring-1 ring-foreground/40",
                  )}
                >
                  <IconByName name={key} />
                </button>
              );
            })}
          </div>
        )}
        <div className="flex justify-end border-t pt-3">
          <Button type="button" variant="ghost" size="sm" disabled={value === null} onClick={() => pick(null)}>
            {text.useDefault}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
