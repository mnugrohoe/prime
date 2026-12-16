"use client";

import { InfoTip } from "@/components/info-tip";
import { useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronRightIcon, MinusIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { TableHead } from "@/components/ui/table";
import type { Messages } from "@/lib/i18n/messages";
import { type Category } from "./category.rules";
import { type ViewText } from "@/components/view-switch";


export const modes = ["list", "cards"] as const;

export interface CategoriesText {
  views: ViewText;
  t: Messages["categories"];
  common: Messages["common"];
  types: Messages["transactionTypes"];
  /** Expense, Income, Transfer, Office: the card view's columns, as the entry form's tabs. */
  modes: Messages["transactions"]["modes"];
  errors: Messages["errors"];
}

export type SortKey = "name" | "type" | "used";

/** A yes or no cell: an icon, and the word for screen readers. */
export function Flag({ on, text }: { on: boolean; text: CategoriesText }) {
  return (
    <span className={cn("inline-flex items-center", !on && "text-muted-foreground")}>
      {on ? <CheckIcon className="size-4" aria-hidden /> : <MinusIcon className="size-4" aria-hidden />}
      <span className="sr-only">{on ? text.t.yes : text.t.no}</span>
    </span>
  );
}

export function SortHead({
  id,
  label,
  sort,
  onSort,
  className,
}: {
  id: SortKey;
  label: string;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === id;
  return (
    <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(id)}
        className="-mx-1 inline-flex items-center gap-1 rounded-md px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        {active && (sort.dir === "asc" ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </TableHead>
  );
}

/** The reason a category cannot be archived, in words; undefined when the reason is not one of these. */
export function activeError(details: unknown, text: CategoriesText): string | undefined {
  const fields = (details as { active?: string[] } | undefined);
  if (fields?.active?.includes("children")) return text.t.errors.children;
  if (fields?.active?.includes("fixed")) return text.t.errors.fixed;
  return undefined;
}

/** A switch with its label; the explanation waits in an info tip (owner 2026-12-08, audit 011). */
export function SwitchRow({
  id,
  label,
  hint,
  tipLabel,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  tipLabel: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <InfoTip label={tipLabel}>{hint}</InfoTip>
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/**
 * Groups fold (owner 2026-12-08, audit 011): a group's children start hidden under it and its chevron opens
 * them. The state is the page's; a search shows every match whatever is folded.
 */
export function useFold(categories: Category[]) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  return {
    isOpen: (group: Category) => open.has(group.appId),
    toggle: (group: Category) =>
      setOpen((current) => {
        const next = new Set(current);
        if (next.has(group.appId)) next.delete(group.appId);
        else next.add(group.appId);
        return next;
      }),
    /** A child of a folded group. */
    hidden: (c: Category) => c.parentAppId !== null && categories.some((g) => g.appId === c.parentAppId) && !open.has(c.parentAppId),
  };
}

export function FoldButton({
  fold,
  category,
  text,
  className,
}: {
  fold: ReturnType<typeof useFold>;
  category: Category;
  text: CategoriesText;
  className?: string;
}) {
  const open = fold.isOpen(category);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-expanded={open}
      aria-label={(open ? text.t.foldClose : text.t.foldOpen).replace("{name}", category.name)}
      onClick={(event) => {
        event.stopPropagation();
        fold.toggle(category);
      }}
      className={cn("size-11 shrink-0 text-muted-foreground md:size-8", className)}
    >
      <ChevronRightIcon className={cn("transition-transform", open && "rotate-90")} />
    </Button>
  );
}
