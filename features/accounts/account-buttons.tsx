"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { PencilIcon, PlusIcon, ScaleIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { NumberFormat } from "@/lib/money";
import type { AccountsText } from "./account-form";
import type { Account } from "./account.rules";

// the form loads after the page, not with it (docs/17-PERFORMANCE.md #4)
const AccountSheet = dynamic(() => import("./account-form").then((m) => m.AccountSheet), { ssr: false });

// The two ways into the account form: "Add account" on the list, "Edit" on an account's page.

export function AddAccountButton({ today, format, text }: { today: string; format: NumberFormat; text: AccountsText }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <PlusIcon /> {text.t.add}
      </Button>
      <AccountSheet open={open} onOpenChange={setOpen} account={null} hasRows={false} today={today} format={format} text={text} />
    </>
  );
}

export function EditAccountButton({
  account,
  hasRows,
  today,
  format,
  text,
}: {
  account: Account;
  hasRows: boolean;
  today: string;
  format: NumberFormat;
  text: AccountsText;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <PencilIcon /> {text.common.edit}
      </Button>
      <AccountSheet open={open} onOpenChange={setOpen} account={account} hasRows={hasRows} today={today} format={format} text={text} />
    </>
  );
}

/** Opens reconcile (R1.8) for one account. */
export function ReconcileButton({ href, label }: { href: string; label: string }) {
  return (
    // a link, not a button: it opens a page
    <Link href={href} className={buttonVariants({ variant: "outline" })}>
      <ScaleIcon /> {label}
    </Link>
  );
}
