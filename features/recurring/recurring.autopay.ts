import "server-only";
import { toIsoDay, todayIn } from "@/lib/dates";
import { listAccounts } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { allTransactionRows, recordTransactions } from "@/features/transactions";
import { listRecurring } from "./recurring.queries";
import { autoPayDue, billState } from "./recurring.rules";

// Auto pay (owner, 2026-12-09: "switch recurring auto pay, if using cc it does that"): a bill charged by
// itself, such as one on a credit card, has its payment recorded by the midnight job, dated its due day,
// on the bill's account and category, as Shared (Bersama). Only periods due in the last AUTO_PAY_DAYS
// (recurring.rules.ts autoPayDue). Safe to run twice: a paid period is not due again.

/** The midnight job's day, as the other steps use it. */
const JOB_TIME_ZONE = "Asia/Jakarta";

export async function runAutoPay(): Promise<{ paid: number; failed: { bill: string; reason: string }[] }> {
  const bills = (await listRecurring()).filter((bill) => bill.autoPay && bill.active);
  // every row is a long read: only when a bill pays by itself
  if (bills.length === 0) return { paid: 0, failed: [] };
  const [rows, accounts, categories] = await Promise.all([allTransactionRows(), listAccounts(), listCategories()]);
  const today = todayIn(JOB_TIME_ZONE);
  const payments = new Map<string, { date: Date; amount: number }[]>();
  for (const row of rows) {
    if (!row.recurring_app_id) continue;
    const list = payments.get(row.recurring_app_id);
    if (list) list.push({ date: row.date, amount: row.amount });
    else payments.set(row.recurring_app_id, [{ date: row.date, amount: row.amount }]);
  }
  const failed: { bill: string; reason: string }[] = [];
  let paid = 0;
  for (const bill of bills) {
    const paidRows = payments.get(bill.appId) ?? [];
    const state = billState(
      { type: bill.type, interval: bill.interval, schedule: bill.schedule, startDate: bill.startDate, endDate: bill.endDate },
      paidRows,
      today,
    );
    const due = autoPayDue(state, today);
    if (due.length === 0) continue;
    // an archived account or category is a person's call, not the job's
    if (!accounts.some((a) => a.appId === bill.accountAppId && a.active) || !categories.some((c) => c.appId === bill.categoryAppId && c.active)) {
      failed.push({ bill: bill.name, reason: "account or category archived" });
      continue;
    }
    try {
      const ids = await recordTransactions(
        due.map((period) => ({
          date: toIsoDay(period.due),
          person: "Bersama",
          categoryAppId: bill.categoryAppId,
          accountAppId: bill.accountAppId,
          // a variable bill pays what it paid last time, as Pay offers
          amount: bill.isVariable ? (state.lastPaidAmount ?? bill.amount) : bill.amount,
          description: bill.name,
          recurringAppId: bill.appId,
          debtAppId: bill.debtAppId,
        })),
      );
      paid += ids.length;
    } catch (error) {
      failed.push({ bill: bill.name, reason: error instanceof Error ? `${error.name}: ${error.message}` : String(error) });
    }
  }
  return { paid, failed };
}
