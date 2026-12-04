"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NumberFormat } from "@/lib/money";
import { AccountSheet, type AccountsText } from "./account-form";
import type { Account } from "./account.rules";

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
