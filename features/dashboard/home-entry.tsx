"use client";

import { createContext, use, useState } from "react";
import { Button } from "@/components/ui/button";
import type { EntryMode } from "@/features/categories/client";
import { EntrySheet, prefilledEntry, type FormTarget, type Lookups, type TransactionsText } from "@/features/transactions/client";
import type { AttentionItem } from "./dashboard-cards";
import { useDayText } from "@/components/day-text";

// Home's entry form (owner 2026-12-09: "not instant open"): Add expense, Add income, Transfer and a bill's
// Pay open the transaction form on Home itself, instead of going to Transactions or Recurring first. The
// form loads when it first opens (EntrySheet); a save refreshes Home.

export interface HomeEntryData {
  lookups: Lookups;
  text: TransactionsText;
  /** "Pay bill" and "{name}, for the period due {date}." (`recurring.payTitle`, `recurring.payNote`). */
  payTitle: string;
  payNote: string;
}

type Bill = Extract<AttentionItem, { kind: "bill" }>;

const HomeEntry = createContext<{ add: (mode: EntryMode) => void; pay: (bill: Bill) => void } | null>(null);

export function HomeEntryProvider({ entry, children }: { entry: HomeEntryData; children: React.ReactNode }) {
  const writeDay = useDayText();
  const [target, setTarget] = useState<FormTarget | null>(null);
  const { lookups } = entry;

  function pay(bill: Bill) {
    if (!bill.pay) return;
    setTarget({
      kind: "copy",
      keepDate: true,
      keepLinks: true,
      title: entry.payTitle,
      note: entry.payNote.replace("{name}", bill.name).replace("{date}", writeDay(new Date(`${bill.pay.due}T00:00:00Z`))),
      // paid today, whichever period it pays (owner 2026-12-08, audit 011), as on Recurring
      entry: prefilledEntry({
        date: lookups.today,
        person: lookups.defaultPerson,
        categoryAppId: bill.pay.categoryAppId,
        accountAppId: bill.pay.accountAppId,
        amount: bill.amount,
        description: bill.name,
        recurringAppId: bill.billAppId,
        debtAppId: bill.pay.debtAppId,
      }),
    });
  }

  return (
    <HomeEntry value={{ add: (mode) => setTarget({ kind: "new", accountAppId: null, mode }), pay }}>
      {children}
      <EntrySheet target={target} onClose={() => setTarget(null)} lookups={lookups} text={entry.text} />
    </HomeEntry>
  );
}

/** Opens the entry form on Home; null outside it (the design system page), where links are used instead. */
export function useHomeEntry() {
  return use(HomeEntry);
}

/** A bill's Pay on Home's attention list. */
export function PayButton({ bill, label }: { bill: Bill; label: string }) {
  const home = useHomeEntry();
  if (!home || !bill.pay) return null;
  return (
    <Button size="sm" variant={bill.overdue ? "default" : "outline"} onClick={() => home.pay(bill)}>
      {label}
      <span className="sr-only"> {bill.name}</span>
    </Button>
  );
}
