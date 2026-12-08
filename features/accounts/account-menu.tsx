"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, PencilIcon, ScaleIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { NumberFormat } from "@/lib/money";
import type { AccountsText } from "./account-form";
import type { Account } from "./account.rules";

const AccountSheet = dynamic(() => import("./account-form").then((m) => m.AccountSheet), { ssr: false });

// Quick actions on an account in the list (owner 2026-12-08, audit 011): Edit account and Reconcile from
// a ⋮ at the end of a table or list row, or from a right click or long press on a card.

interface MenuProps {
  account: Account;
  hasRows: boolean;
  today: string;
  format: NumberFormat;
  text: AccountsText;
  reconcileHref: string;
  /** "Reconcile". */
  reconcileLabel: string;
  /** "Actions for {name}". */
  menuLabel: string;
}

function useAccountMenu({ account, hasRows, today, format, text, reconcileHref, reconcileLabel }: MenuProps) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const items = (
    <>
      <DropdownMenuItem onClick={() => setEditing(true)}>
        <PencilIcon /> {text.t.edit}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => router.push(reconcileHref)}>
        <ScaleIcon /> {reconcileLabel}
      </DropdownMenuItem>
    </>
  );
  const sheet = editing && (
    <AccountSheet open onOpenChange={setEditing} account={account} hasRows={hasRows} today={today} format={format} text={text} />
  );
  return { items, sheet };
}

/** The ⋮ of a row. It sits above the row's link, which covers the row. */
export function AccountRowMenu({ className, ...props }: MenuProps & { className?: string }) {
  const { items, sheet } = useAccountMenu(props);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={props.menuLabel.replace("{name}", props.account.name)}
              className={cn("relative z-10 size-11 text-muted-foreground md:size-8", className)}
            />
          }
        >
          <MoreVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{items}</DropdownMenuContent>
      </DropdownMenu>
      {sheet}
    </>
  );
}

/** A card with the same actions on a right click or a long press. */
export function AccountCardMenu({ children, ...props }: MenuProps & { children: React.ReactNode }) {
  const { items, sheet } = useAccountMenu(props);
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger render={<div />}>{children}</ContextMenuTrigger>
        <ContextMenuContent aria-label={props.menuLabel.replace("{name}", props.account.name)}>{items}</ContextMenuContent>
      </ContextMenu>
      {sheet}
    </>
  );
}
