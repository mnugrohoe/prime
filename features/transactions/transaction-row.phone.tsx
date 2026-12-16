"use client";

import { CategoryIcon } from "@/features/categories/client";
import { ArrowLeftRightIcon, ChevronRightIcon, CopyIcon, MoreVerticalIcon, PencilIcon, SplitIcon, Unlink2Icon, Trash2Icon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Money } from "@/components/money";
import { getColorByString } from "@/lib/utils/color";
import { cn } from "cn";
import type { ListRow, Lookups } from "./transaction.view";
import { type TransactionsText } from "./transaction-list-parts";
import { useTransactionList } from "./use-transaction-list";

export function PhoneRow({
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
