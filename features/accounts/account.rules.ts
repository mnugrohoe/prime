import type { Currency, Person } from "@/lib/domain";
import { roundMoney, toIdr } from "@/lib/money";
import { calendarDate } from "@/lib/dates";

// Pure rules of accounts (docs/04-DATABASE.md §3 and §5). No Sheets calls.

export const accountTypes = ["CASH", "BANK", "EWALLET", "CREDIT_CARD", "SAVINGS"] as const;
export type AccountType = (typeof accountTypes)[number];

export interface Account {
  appId: string;
  name: string;
  currency: Currency;
  type: AccountType;
  person: Person | null;
  creditLimit: number | null;
  statementDay: number | null;
  dueDay: number | null;
  target: number | null;
  remarks: string;
  /** Card brand and network: "", "<brand>" or "<brand>/<network>" (lib/account-brands.ts). */
  logo: string;
  /** The owner's card color, `#rrggbb`, or "" for the brand's. */
  color: string;
  active: boolean;
}

/** An account with what the rows say about it. */
export interface AccountWithBalance extends Account {
  /** Sum of its signed rows, in the account currency. */
  balance: number;
  /** The balance at the current rate; null when the currency has no rate yet. */
  balanceIdr: number | null;
  /** Card limit left, or the savings target still to go; null for other types. */
  remaining: number | null;
  /** Card installments not charged yet: they take limit, not balance. 0 for other accounts. */
  installments: number;
  rowCount: number;
  /** Signed sum of its rows dated after today, in the account currency: not in `balance` yet. 0 when none. */
  scheduled: number;
}

/** A card's payment or statement day in a month (1 to 12, rolling over); a day the month lacks is its last. */
export function dayOfMonthIn(year: number, month: number, day: number): Date {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return calendarDate(year, month, Math.min(day, last));
}

/** The next payment day on or after today. */
export function nextDueDate(dueDay: number, today: Date): Date {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const due = dayOfMonthIn(y, m, dueDay);
  return due < today ? dayOfMonthIn(y, m + 1, dueDay) : due;
}

/** The last statement day before a payment day: what was owed then is what that payment covers. */
export function statementBefore(statementDay: number, due: Date): Date {
  const y = due.getUTCFullYear();
  const m = due.getUTCMonth() + 1;
  const sameMonth = dayOfMonthIn(y, m, statementDay);
  return sameMonth < due ? sameMonth : dayOfMonthIn(y, m - 1, statementDay);
}

/** Card: limit plus balance (spending makes it negative). Savings: target minus balance. */
export function remainingOf(account: Pick<Account, "type" | "creditLimit" | "target">, balance: number): number | null {
  if (account.type === "CREDIT_CARD" && account.creditLimit !== null) return account.creditLimit + balance;
  if (account.type === "SAVINGS" && account.target !== null) return account.target - balance;
  return null;
}

export function withBalance(
  account: Account,
  balance: number,
  rowCount: number,
  rates: Record<string, number>,
  installments = 0,
  scheduled = 0,
): AccountWithBalance {
  const rounded = roundMoney(balance);
  const rate = rates[account.currency];
  return {
    ...account,
    balance: rounded,
    balanceIdr: rate === undefined ? null : roundMoney(toIdr(rounded, account.currency, rate)),
    remaining: remainingOf(account, account.type === "CREDIT_CARD" ? rounded - installments : rounded),
    installments: account.type === "CREDIT_CARD" ? installments : 0,
    rowCount,
    scheduled: roundMoney(scheduled),
  };
}

/** The card fields only make sense on a card, the target only on savings: others are cleared. */
export function typeFields(
  type: AccountType,
  fields: { creditLimit: number | null; statementDay: number | null; dueDay: number | null; target: number | null },
) {
  const card = type === "CREDIT_CARD";
  return {
    creditLimit: card ? fields.creditLimit : null,
    statementDay: card ? fields.statementDay : null,
    dueDay: card ? fields.dueDay : null,
    target: type === "SAVINGS" ? fields.target : null,
  };
}

/**
 * The accounts with money in them, in their order, and the ones at exactly zero, which a list folds behind
 * "Show {count} empty" (redesign stage 4): a row of Rp 0 tells nobody anything and pushes the rest down.
 */
export function splitEmpty<T extends { balance: number }>(accounts: T[]): { withMoney: T[]; empty: T[] } {
  const withMoney: T[] = [];
  const empty: T[] = [];
  for (const account of accounts) (account.balance === 0 ? empty : withMoney).push(account);
  return { withMoney, empty };
}
