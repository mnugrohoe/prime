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

/**
 * Rows the in-app chat keeps in a stored answer. The model and the MCP door still get TOP; the chat shows TOP
 * and opens the rest on a tap, so "and N more" is only text past this many.
 */
export const KEPT = 50;

/** The list keys of an answer, in the shape the summaries below return. */
const LISTS = ["accounts", "categories", "entries", "bills", "todos"] as const;

/** An answer cut to `limit` rows, the cut rows added to `more`. For a door that has no room to open the rest. */
export function cutAnswer(data: Record<string, unknown>, limit = TOP): Record<string, unknown> {
  const key = LISTS.find((k) => Array.isArray(data[k]));
  if (!key) return data;
  const rows = data[key] as unknown[];
  if (rows.length <= limit) return data;
  return { ...data, [key]: rows.slice(0, limit), more: (typeof data.more === "number" ? data.more : 0) + rows.length - limit };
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
export function balancesSummary(accounts: BalanceRow[], limit = TOP) {
  const active = accounts.filter((a) => a.active).sort((a, b) => Math.abs(b.balanceIdr ?? 0) - Math.abs(a.balanceIdr ?? 0));
  const list = top(active, limit);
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
export function spendingSummary(rows: CategoryMonth[], limit = TOP) {
  const spending = rows.filter((r) => r.spent > 0).sort((a, b) => b.spent - a.spent);
  const list = top(spending, limit);
  return {
    totalIdr: idr(spending.reduce((sum, r) => sum + r.spent, 0)),
    categories: list.rows.map((r) => ({ name: r.name, spentIdr: idr(r.spent) })),
    more: list.more,
  };
}

/** What each budgeted category has left this month (negative: over), the most over first, and the sum. */
export function budgetSummary(rows: CategoryMonth[], limit = TOP) {
  const budgeted = rows.filter((r) => r.budget !== null).map((r) => ({ name: r.name, budgetIdr: idr(r.budget!), spentIdr: idr(r.spent), leftIdr: idr(r.budget! - r.spent) }));
  budgeted.sort((a, b) => a.leftIdr - b.leftIdr || a.name.localeCompare(b.name));
  const list = top(budgeted, limit);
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
  /** Income is rare, so the list marks it; absent or false is an expense or a transfer. */
  income?: boolean;
}

/** The latest entries first; `rows` are already filtered. */
export function entriesSummary(rows: EntryRow[], limit = TOP) {
  const list = top([...rows].sort((a, b) => b.date.localeCompare(a.date)), limit);
  return { entryCount: list.total, entries: list.rows, more: list.more };
}

export interface BillRow {
  name: string;
  amount: number;
  due: string;
  days: number;
  overdue: boolean;
}

export function billsSummary(bills: BillRow[], limit = TOP) {
  const list = top(bills, limit);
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
export function todosSummary(rows: TodoRow[], limit = TOP) {
  const list = top(rows, limit);
  return {
    openCount: list.total,
    overdueCount: rows.filter((r) => r.overdue).length,
    todos: list.rows.map((r) => ({ title: r.title, assignee: r.assignee, dueDate: r.dueDate, overdue: r.overdue })),
    more: list.more,
  };
}

export interface CompareRow {
  name: string;
  spentIdr: number;
}

/**
 * Two periods of spending side by side: each total, the change, and the categories that moved most (by size of the
 * change, not by direction). A category that exists in one period only counts as 0 in the other.
 */
export function compareSummary(first: CategoryMonth[], second: CategoryMonth[], limit = TOP) {
  const sums = (rows: CategoryMonth[]) => new Map(rows.filter((r) => r.spent > 0).map((r) => [r.name, r.spent]));
  const a = sums(first);
  const b = sums(second);
  const names = [...new Set([...a.keys(), ...b.keys()])];
  const moved = names
    .map((name) => ({ name, firstIdr: idr(a.get(name) ?? 0), secondIdr: idr(b.get(name) ?? 0) }))
    .map((r) => ({ ...r, changeIdr: r.secondIdr - r.firstIdr }))
    .filter((r) => r.changeIdr !== 0)
    .sort((x, y) => Math.abs(y.changeIdr) - Math.abs(x.changeIdr) || x.name.localeCompare(y.name));
  const list = top(moved, limit);
  const total = (m: Map<string, number>) => idr([...m.values()].reduce((sum, n) => sum + n, 0));
  return {
    firstIdr: total(a),
    secondIdr: total(b),
    changeIdr: total(b) - total(a),
    categories: list.rows,
    more: list.more,
  };
}

export interface FlowMonth {
  month: string;
  incomeIdr: number;
  spentIdr: number;
}

/** Month by month: income, spending and what was left, the average left, and the months that spent more than came in. Newest month last. */
export function cashflowSummary(months: FlowMonth[], limit = TOP) {
  const rows = months.map((m) => ({ month: m.month, incomeIdr: idr(m.incomeIdr), spentIdr: idr(m.spentIdr), netIdr: idr(m.incomeIdr - m.spentIdr) }));
  const over = rows.filter((r) => r.netIdr < 0).map((r) => r.month);
  const list = top(rows.slice().reverse(), limit);
  return {
    monthCount: rows.length,
    incomeIdr: rows.reduce((sum, r) => sum + r.incomeIdr, 0),
    spentIdr: rows.reduce((sum, r) => sum + r.spentIdr, 0),
    averageNetIdr: rows.length === 0 ? 0 : idr(rows.reduce((sum, r) => sum + r.netIdr, 0) / rows.length),
    overspentMonths: over,
    months: list.rows.reverse(),
    more: list.more,
  };
}

/** Whether an entry passes the amount and income filters of the entries list. `amount` is in the account's own currency. */
export function passesEntryFilter(entry: { amount: number; income: boolean }, filter: { min?: number; max?: number; kind?: "income" | "expense" }): boolean {
  if (filter.min !== undefined && entry.amount < filter.min) return false;
  if (filter.max !== undefined && entry.amount > filter.max) return false;
  if (filter.kind === "income" && !entry.income) return false;
  if (filter.kind === "expense" && entry.income) return false;
  return true;
}
