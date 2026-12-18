// Debts: money borrowed or lent (docs/04-DATABASE.md §3). Pure, shared by the model, the schema and the
// Debts page.

import type { Currency } from "@/lib/domain";

export const debtTypes = ["BORROWED", "LENT"] as const;
export type DebtType = (typeof debtTypes)[number];

/** A row linked to a debt, as the ledger keeps it (features/transactions DebtRow). */
export interface DebtEntry {
  appId: string;
  day: string;
  amount: number;
  income: boolean;
}

export interface DebtProgress {
  /** The amount on the debt plus every later row that moved money the debt's way ("Record more"). */
  principal: number;
  /** Rows that moved money back: expense rows on a borrowed debt, income rows on a lent one (Q66). */
  repaid: number;
  /** Principal less repaid, never below 0. */
  remaining: number;
  settled: boolean;
}

/**
 * Where a debt stands, from its rows (Q66). For BORROWED, income rows are money received and expense rows
 * are repayments; for LENT, expense rows are money lent and income rows repayments received. The row the
 * debt started with (`initialTransactionAppId`) is the amount itself, so it is not counted again.
 * The spreadsheet's `payment` column adds every linked row, so it reads more money as a repayment; this
 * is what the app shows.
 */
export function debtProgress(
  debt: { type: DebtType; amount: number; initialTransactionAppId: string | null },
  rows: DebtEntry[],
): DebtProgress {
  let more = 0;
  let repaid = 0;
  for (const row of rows) {
    if (row.appId && row.appId === debt.initialTransactionAppId) continue;
    const towardsDebt = debt.type === "BORROWED" ? row.income : !row.income;
    if (towardsDebt) more += row.amount;
    else repaid += row.amount;
  }
  const principal = debt.amount + more;
  const remaining = Math.max(0, principal - repaid);
  return { principal, repaid, remaining, settled: remaining <= 0 };
}

/** The category a new row takes: a repayment, or more money the debt's way (Q66). */
export function debtCategoryName(type: DebtType, action: "repay" | "more"): "Loan Expense" | "Loan Income" {
  const outgoing = type === "BORROWED" ? action === "repay" : action === "more";
  return outgoing ? "Loan Expense" : "Loan Income";
}

/** `months` after a calendar date, on the same day of the month, or on the month's last day. */
export function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), last)));
}

/** A card installment: what it costs in all, and the day of its last monthly charge. */
export function installmentPlan(monthly: number, months: number, firstDate: Date): { total: number; endDate: Date } {
  return { total: Math.round(monthly * months * 100) / 100, endDate: addMonths(firstDate, months - 1) };
}

/**
 * The entries a new installment writes at once (owner, 2026-12-14): the one-time admin fee, dated the first
 * charge and outside the debt, then each charge already due, linked to the bill and the debt. The midnight
 * job finds those periods paid and records only the later ones.
 */
export function installmentEntries(
  plan: {
    name: string;
    monthly: number;
    adminFee: number | null;
    adminCategoryAppId: string | null;
    categoryAppId: string;
    accountAppId: string;
    firstDate: Date;
  },
  links: { billAppId: string; debtAppId: string },
  due: Date[],
) {
  const base = { person: "Bersama" as const, accountAppId: plan.accountAppId };
  const fee =
    plan.adminFee !== null && plan.adminCategoryAppId !== null
      ? [{ ...base, date: plan.firstDate, categoryAppId: plan.adminCategoryAppId, amount: plan.adminFee, description: `${plan.name} (admin)` }]
      : [];
  const charges = due.map((date) => ({
    ...base,
    date,
    categoryAppId: plan.categoryAppId,
    amount: plan.monthly,
    description: plan.name,
    recurringAppId: links.billAppId,
    debtAppId: links.debtAppId,
  }));
  return [...fee, ...charges];
}

/**
 * What installments still take of each card's limit (owner 2026-12-14): the card's balance holds only the
 * charges already made, so the open amount of every borrowed debt with a bill on the card counts too. A
 * debt with several bills counts once.
 */
export function cardInstallments(
  debts: { appId: string; type: DebtType; amount: number; initialTransactionAppId: string | null }[],
  rows: Record<string, DebtEntry[]>,
  bills: { accountAppId: string; debtAppId: string | null }[],
): Record<string, number> {
  const owed: Record<string, number> = {};
  for (const debt of debts) {
    if (debt.type !== "BORROWED") continue;
    const bill = bills.find((b) => b.debtAppId === debt.appId);
    if (!bill) continue;
    const { remaining } = debtProgress(debt, rows[debt.appId] ?? []);
    owed[bill.accountAppId] = (owed[bill.accountAppId] ?? 0) + remaining;
  }
  return owed;
}

/** A debt as the wealth netting reads it (Q65): its type, amount, start day and the account it sits on. */
export interface NettedDebt {
  appId: string;
  type: DebtType;
  amount: number;
  date: Date;
  accountAppId: string | null;
  initialTransactionAppId: string | null;
}

/** +1 for money lent (still ours), -1 for money borrowed (still owed). */
const nettingSign = (type: DebtType) => (type === "LENT" ? 1 : -1);

/**
 * What the open debts add to wealth now, in IDR (Q65): the open remaining of every lent debt less the open
 * remaining of every borrowed debt. Borrowing Rp 10.000.000 adds that much cash and that much open debt, so
 * wealth does not move. `idr` turns an amount on the debt's account into IDR; it returns null for a
 * currency without a rate, and such a debt stays out, as its account does.
 */
export function openDebtNet(debts: NettedDebt[], rows: Record<string, DebtEntry[]>, idr: (accountAppId: string | null, amount: number) => number | null): number {
  let total = 0;
  for (const debt of debts) {
    const { remaining } = debtProgress(debt, rows[debt.appId] ?? []);
    const value = idr(debt.accountAppId, remaining);
    if (value !== null) total += nettingSign(debt.type) * value;
  }
  return Math.round(total * 100) / 100;
}

/**
 * The two sides of that netting, for the Wealth breakdown: what others still owe the household (lent) and
 * what the household still owes (borrowed), each in IDR and positive. `lent - borrowed` is `openDebtNet`.
 */
export function openDebtSides(debts: NettedDebt[], rows: Record<string, DebtEntry[]>, idr: (accountAppId: string | null, amount: number) => number | null): { lent: number; borrowed: number } {
  let lent = 0;
  let borrowed = 0;
  for (const debt of debts) {
    const { remaining } = debtProgress(debt, rows[debt.appId] ?? []);
    const value = idr(debt.accountAppId, remaining);
    if (value === null) continue;
    if (debt.type === "LENT") lent += value;
    else borrowed += value;
  }
  return { lent: Math.round(lent * 100) / 100, borrowed: Math.round(borrowed * 100) / 100 };
}

/**
 * The same netting as changes by day, for the wealth history: on each day a debt's open remaining moved (its
 * start, more money its way, a repayment), the change it makes to wealth in IDR. Days after `today` are left
 * out. Summed over every day up to today it equals `openDebtNet`.
 */
export function debtNetByDay(
  debts: NettedDebt[],
  rows: Record<string, DebtEntry[]>,
  idr: (accountAppId: string | null, amount: number) => number | null,
  today: string,
): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const debt of debts) {
    const steps: { day: string; towards: number; back: number }[] = [{ day: debt.date.toISOString().slice(0, 10), towards: debt.amount, back: 0 }];
    for (const row of rows[debt.appId] ?? []) {
      if (row.appId && row.appId === debt.initialTransactionAppId) continue;
      const towardsDebt = debt.type === "BORROWED" ? row.income : !row.income;
      steps.push({ day: row.day, towards: towardsDebt ? row.amount : 0, back: towardsDebt ? 0 : row.amount });
    }
    steps.sort((a, b) => a.day.localeCompare(b.day));
    let principal = 0;
    let repaid = 0;
    let before = 0;
    for (const step of steps) {
      if (step.day > today) break;
      principal += step.towards;
      repaid += step.back;
      const remaining = Math.max(0, principal - repaid);
      const change = idr(debt.accountAppId, remaining - before);
      before = remaining;
      if (change === null || change === 0) continue;
      byDay.set(step.day, (byDay.get(step.day) ?? 0) + nettingSign(debt.type) * change);
    }
  }
  return byDay;
}

/** A credit card that owes money, as Debts lists it beside the loans (redesign stage 4). */
export interface CardDebt {
  appId: string;
  name: string;
  currency: Currency;
  /** What it owes, in its own currency, above zero. */
  owed: number;
  /** The next payment day (yyyy-MM-dd), or null when the card has no due day. */
  due: string | null;
}

/**
 * The cards that owe money, soonest payment first, those with no due day last (audit: Home shows Card debt, but
 * Debts did not list it, so it was looked for there in vain). A card is a debt for as long as its balance is below 0.
 */
export function cardDebts(
  accounts: readonly { appId: string; name: string; type: string; active: boolean; currency: Currency; dueDay: number | null; balance: number }[],
  nextDue: (dueDay: number) => string,
): CardDebt[] {
  return accounts
    .filter((a) => a.active && a.type === "CREDIT_CARD" && a.balance < 0)
    .map((a) => ({ appId: a.appId, name: a.name, currency: a.currency, owed: -a.balance, due: a.dueDay === null ? null : nextDue(a.dueDay) }))
    .sort((a, b) => (a.due === null ? 1 : 0) - (b.due === null ? 1 : 0) || (a.due ?? "").localeCompare(b.due ?? "") || a.name.localeCompare(b.name));
}
