import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { listRecurring } from "@/features/recurring";
import { getLedger, loadLookups, transactionsText } from "@/features/transactions";
import { toIsoDay } from "@/lib/dates";
import { getMessages } from "@/lib/i18n/dictionaries";
import { DebtsBoard } from "./debts-board";
import { listDebts } from "./debt.queries";
import { debtProgress } from "./debt.rules";

// Debts (R2, docs/02-DESIGN.md §3.10): money borrowed and lent, each with what is still open, worked
// out from the entries that point to it (debt.rules.ts, Q66). Record repayment and Record more open the
// transaction form with the Loan category and the debt link.

export async function generateMetadata(): Promise<Metadata> {
  const { debts } = await getMessages();
  return { title: debts.title };
}

export async function DebtsScreen() {
  const user = await requireSession();
  const [messages, debts, ledger, lookups, bills] = await Promise.all([getMessages(), listDebts(), getLedger(), loadLookups(user), listRecurring()]);
  return (
    <DebtsBoard
      debts={debts.map((debt) => {
        const rows = ledger.debts[debt.appId] ?? [];
        const bill = bills.find((b) => b.debtAppId === debt.appId && b.active);
        return {
          bill: bill
            ? { appId: bill.appId, name: bill.name, amount: bill.amount, categoryAppId: bill.categoryAppId, accountAppId: bill.accountAppId }
            : null,
          appId: debt.appId,
          name: debt.name,
          type: debt.type,
          date: toIsoDay(debt.date),
          description: debt.description,
          amount: debt.amount,
          accountAppId: debt.accountAppId,
          remarks: debt.remarks,
          initialTransactionAppId: debt.initialTransactionAppId,
          ...debtProgress(debt, rows),
          entries: [...rows].sort((a, b) => b.day.localeCompare(a.day)),
        };
      })}
      lookups={lookups}
      text={{ views: messages.common.views, t: messages.debts, common: messages.common, errors: messages.errors, entry: transactionsText(messages) }}
    />
  );
}
