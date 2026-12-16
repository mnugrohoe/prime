// What the assistant's tools hand to a model (C1, Q119): short summaries, never the raw lists. Every list
// is cut to a few rows with the count of the rest, so the input to a model stays small. Pure.

/** Rows a tool lists before it only counts the rest. */
export const TOP = 5;

export interface Listed<T> {
  total: number;
  rows: T[];
  /** How many more there are than `rows` shows. */
  more: number;
}

export function top<T>(rows: T[], limit = TOP): Listed<T> {
  return { total: rows.length, rows: rows.slice(0, limit), more: Math.max(0, rows.length - limit) };
}

export type NameMatch<T> = { kind: "one"; item: T } | { kind: "many"; items: T[] } | { kind: "none" };

/** An exact name (any case) wins; otherwise the names containing the text. Two readings are "many", never a guess. */
export function matchName<T extends { name: string }>(items: T[], query: string): NameMatch<T> {
  const text = query.trim().toLowerCase();
  if (!text) return { kind: "none" };
  const exact = items.filter((i) => i.name.trim().toLowerCase() === text);
  const found = exact.length > 0 ? exact : items.filter((i) => i.name.toLowerCase().includes(text));
  if (found.length === 1) return { kind: "one", item: found[0]! };
  return found.length === 0 ? { kind: "none" } : { kind: "many", items: found };
}

const idr = (n: number) => Math.round(n);

export interface BalanceRow {
  name: string;
  type: string;
  currency: string;
  balance: number;
  balanceIdr: number | null;
  active: boolean;
}

/** Active accounts, the largest first, with the total in IDR. */
export function balancesSummary(accounts: BalanceRow[]) {
  const active = accounts.filter((a) => a.active).sort((a, b) => Math.abs(b.balanceIdr ?? 0) - Math.abs(a.balanceIdr ?? 0));
  const list = top(active);
  return {
    totalIdr: idr(active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0)),
    accountCount: list.total,
    accounts: list.rows.map((a) => ({ name: a.name, type: a.type, currency: a.currency, balance: a.balance, balanceIdr: a.balanceIdr === null ? null : idr(a.balanceIdr) })),
    more: list.more,
  };
}

export interface CategoryMonth {
  name: string;
  spent: number;
  budget: number | null;
}

/** This month's spending in IDR: the total and the largest categories. */
export function spendingSummary(rows: CategoryMonth[]) {
  const spending = rows.filter((r) => r.spent > 0).sort((a, b) => b.spent - a.spent);
  const list = top(spending);
  return {
    totalIdr: idr(spending.reduce((sum, r) => sum + r.spent, 0)),
    categories: list.rows.map((r) => ({ name: r.name, spentIdr: idr(r.spent) })),
    more: list.more,
  };
}

/** What each budgeted category has left this month (negative: over), the most over first, and the sum. */
export function budgetSummary(rows: CategoryMonth[]) {
  const budgeted = rows.filter((r) => r.budget !== null).map((r) => ({ name: r.name, budgetIdr: idr(r.budget!), spentIdr: idr(r.spent), leftIdr: idr(r.budget! - r.spent) }));
  budgeted.sort((a, b) => a.leftIdr - b.leftIdr || a.name.localeCompare(b.name));
  const list = top(budgeted);
  return {
    budgetIdr: budgeted.reduce((sum, r) => sum + r.budgetIdr, 0),
    spentIdr: budgeted.reduce((sum, r) => sum + r.spentIdr, 0),
    leftIdr: budgeted.reduce((sum, r) => sum + r.leftIdr, 0),
    categoryCount: list.total,
    categories: list.rows,
    more: list.more,
  };
}

export interface EntryRow {
  date: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
}

/** The latest entries first; `rows` are already filtered. */
export function entriesSummary(rows: EntryRow[]) {
  const list = top([...rows].sort((a, b) => b.date.localeCompare(a.date)));
  return { entryCount: list.total, entries: list.rows, more: list.more };
}

export interface BillRow {
  name: string;
  amount: number;
  due: string;
  days: number;
  overdue: boolean;
}

export function billsSummary(bills: BillRow[]) {
  const list = top(bills);
  return {
    billCount: list.total,
    overdueCount: bills.filter((b) => b.overdue).length,
    totalIdr: idr(bills.reduce((sum, b) => sum + b.amount, 0)),
    bills: list.rows.map((b) => ({ name: b.name, amountIdr: idr(b.amount), due: b.due, days: b.days, overdue: b.overdue })),
    more: list.more,
  };
}

export interface TodoRow {
  title: string;
  assignee: string;
  dueDate: string | null;
  overdue: boolean;
}

/** `rows` are the open to-dos, already filtered and ordered. */
export function todosSummary(rows: TodoRow[]) {
  const list = top(rows);
  return {
    openCount: list.total,
    overdueCount: rows.filter((r) => r.overdue).length,
    todos: list.rows.map((r) => ({ title: r.title, assignee: r.assignee, dueDate: r.dueDate, overdue: r.overdue })),
    more: list.more,
  };
}
