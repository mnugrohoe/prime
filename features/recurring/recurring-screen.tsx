import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { debtProgress, listDebts } from "@/features/debts";
import { getLedger, loadLookups, transactionsText } from "@/features/transactions";
import { toIsoDay, todayIn } from "@/lib/dates";
import { getMessages } from "@/lib/i18n/dictionaries";
import { RecurringBoard } from "./recurring-board";
import { billBoard } from "./recurring.board";
import { listRecurring } from "./recurring.queries";

// Recurring bills (R2, docs/02-DESIGN.md §3.10): every bill in the section it is in today, worked out
// from its payments (recurring.board.ts); Pay opens the transaction form filled in with the bill.

export async function generateMetadata(): Promise<Metadata> {
  const { recurring } = await getMessages();
  return { title: recurring.title };
}

export async function RecurringScreen() {
  const user = await requireSession();
  const [messages, bills, ledger, debts, lookups] = await Promise.all([getMessages(), listRecurring(), getLedger(), listDebts(), loadLookups(user)]);
  const rows = billBoard(bills, ledger.payments, todayIn(user.timezone));
  return (
    <RecurringBoard
      bills={bills.map((bill, i) => ({
        ...bill,
        ...rows[i]!,
        startDate: toIsoDay(bill.startDate),
        endDate: bill.endDate ? toIsoDay(bill.endDate) : null,
      }))}
      debts={debts.map((d) => ({
        appId: d.appId,
        name: d.name,
        open: d.active !== false && !debtProgress(d, ledger.debts[d.appId] ?? []).settled,
      }))}
      lookups={lookups}
      text={{ views: messages.common.views, t: messages.recurring, common: messages.common, errors: messages.errors, entry: transactionsText(messages) }}
    />
  );
}
