"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { Person } from "@/lib/domain";
import type { FormTarget } from "./transaction-form";
import type { Transaction } from "./transaction.rules";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";

// The transaction form for pages other than the list: Pay bill (Recurring), Record repayment and Record
// more (Debts). The form loads when it first opens; a save refreshes the lists and the page.

const TransactionSheet = dynamic(() => import("./transaction-form").then((m) => m.TransactionSheet), { ssr: false });

export function EntrySheet({
  target,
  onClose,
  onSaved,
  lookups,
  text,
}: {
  target: FormTarget | null;
  onClose: () => void;
  /** After the save, with the new rows' ids. */
  onSaved?: (appIds: string[]) => void;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return (
    <TransactionSheet
      target={target}
      onClose={onClose}
      onSaved={(appIds) => {
        void queryClient.invalidateQueries({ queryKey: ["transactions"] });
        onSaved?.(appIds);
        router.refresh();
      }}
      lookups={lookups}
      text={text}
    />
  );
}

/** A new entry to open the form with (a `copy` target): amount 0 leaves the field empty. */
export function prefilledEntry(fields: {
  date: string;
  person: Person;
  categoryAppId: string;
  accountAppId: string;
  amount: number;
  description: string;
  recurringAppId?: string | null;
  debtAppId?: string | null;
}): Transaction {
  return {
    appId: "prefill",
    date: new Date(`${fields.date}T00:00:00Z`),
    person: fields.person,
    categoryAppId: fields.categoryAppId,
    accountAppId: fields.accountAppId,
    amount: fields.amount,
    description: fields.description,
    recurringAppId: fields.recurringAppId ?? null,
    debtAppId: fields.debtAppId ?? null,
    analyticsAccountAppId: null,
    groupId: null,
    sourceType: null,
    sourceAppId: null,
    updatedAt: null,
  };
}
