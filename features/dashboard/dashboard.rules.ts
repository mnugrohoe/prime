import { calendarDate, toIsoDay } from "@/lib/dates";
import type { ServiceDue } from "@/features/maintenance/maintenance.dues";
import { roundMoney } from "@/lib/money";
import type { Ledger } from "@/features/transactions";
import type { Series } from "@/features/accounts/account-history.rules";
import { billState } from "@/features/recurring/recurring.rules";
import { nextDueDate } from "@/features/accounts/account.rules";
import type { Recurring } from "@/features/recurring";
import type { Budget } from "@/features/budgets";

// Home's numbers beyond the month's net (owner 2026-12-07: more cards, in the draft's grid): the cash
// flow of the last months, net worth at each month's end, this month's spending by category against
// the budgets, card payments and bills coming due, and the one list of what needs attention. Pure:
// the loader passes the rows, rates and today (a calendar date at UTC midnight).

/** Amount in IDR, or null when the currency has no rate yet. */
export type ToIdr = (accountAppId: string, amount: number) => number | null;

const DAY = 86_400_000;
const monthKey = (date: Date) => toIsoDay(date).slice(0, 7);
const shiftMonth = (date: Date, by: number) => calendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1 + by, 1);
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const daysFrom = (today: Date, day: Date) => Math.round((day.getTime() - today.getTime()) / DAY);

/** The month keys ("2026-07") of the last `count` months, this one last. */
export function lastMonths(today: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => monthKey(shiftMonth(today, i - count + 1)));
}

/** Income and expense in IDR per month, oldest first, this month last. Transfers are left out. */
export function cashFlow(months: Ledger["months"], toIdr: ToIdr, today: Date, count = 6) {
  return lastMonths(today, count).map((month) => {
    let income = 0;
    let expense = 0;
    for (const [accountAppId, sums] of Object.entries(months[month] ?? {})) {
      income += toIdr(accountAppId, sums.income) ?? 0;
      expense += toIdr(accountAppId, sums.expense) ?? 0;
    }
    return { month, in: roundMoney(income), out: roundMoney(expense) };
  });
}

/**
 * Net worth at the end of each of the last `count` months, this month's being today's: the points of
 * the tile's small line. A month before the history starts is left out.
 */
export function monthEnds(series: Series, today: Date, count = 6): number[] {
  const start = new Date(`${series.start}T00:00:00Z`);
  const points: number[] = [];
  for (const month of lastMonths(today, count)) {
    const next = shiftMonth(new Date(`${month}-01T00:00:00Z`), 1);
    const end = Math.min(daysFrom(start, next) - 1, series.values.length - 1);
    if (end >= 0) points.push(series.values[end]!);
  }
  return points;
}

/**
 * This month's net (income less expense, in IDR) added up day by day, from the 1st to today or to the
 * last day with entries, whichever is later: the line under Home's net, ending at the month's net.
 */
export function runningNet(days: Ledger["days"], toIdr: ToIdr, today: Date): { day: string; value: number }[] {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const prefix = monthKey(today);
  let last = today.getUTCDate();
  for (const key of Object.keys(days)) if (key.startsWith(prefix)) last = Math.max(last, Number(key.slice(8, 10)));
  let sum = 0;
  return Array.from({ length: last }, (_, i) => {
    const day = toIsoDay(calendarDate(y, m, i + 1));
    for (const [accountAppId, amount] of Object.entries(days[day] ?? {})) sum += toIdr(accountAppId, amount) ?? 0;
    return { day, value: roundMoney(sum) };
  });
}

/** Net worth every `step` days over the last `span` days, today last: the stat tile's line, smoother than month ends. */
export function wealthTrend(series: Series, span = 182, step = 7): number[] {
  const end = series.values.length - 1;
  const points: number[] = [];
  for (let i = end; i >= 0 && i > end - span; i -= step) points.unshift(series.values[i]!);
  return points;
}

export interface CategorySpend {
  categoryAppId: string;
  spent: number;
  /** This month's budget for the category, or null when it has none. */
  budget: number | null;
}

/**
 * The budget of each category in a month (a budget runs from its start to its end date). Where two cover the month, the one
 * with the later start wins (Q62, Q108); with the same start, the newer row (app_id is a UUID v7).
 */
export function budgetsFor(budgets: Budget[], today: Date): Map<string, number> {
  const first = shiftMonth(today, 0);
  const last = calendarDate(first.getUTCFullYear(), first.getUTCMonth() + 1, daysIn(first.getUTCFullYear(), first.getUTCMonth() + 1));
  const winner = new Map<string, Budget>();
  for (const b of budgets) {
    if (!b.categoryAppId || b.startDate > last || (b.endDate && b.endDate < first)) continue;
    const held = winner.get(b.categoryAppId);
    if (!held || b.startDate > held.startDate || (+b.startDate === +held.startDate && b.appId > held.appId)) winner.set(b.categoryAppId, b);
  }
  return new Map([...winner].map(([categoryAppId, b]) => [categoryAppId, b.amountIdr]));
}

/** This month's expense per category in IDR, largest first, with each category's budget; budgeted categories with nothing spent too, larger budgets first. */
export function spendingThisMonth(spending: Ledger["spending"], budgets: Map<string, number>, toIdr: ToIdr, today: Date): CategorySpend[] {
  const spent = new Map<string, number>();
  for (const [categoryAppId, byAccount] of Object.entries(spending[monthKey(today)] ?? {})) {
    let sum = 0;
    for (const [accountAppId, amount] of Object.entries(byAccount)) sum += toIdr(accountAppId, amount) ?? 0;
    spent.set(categoryAppId, roundMoney(sum));
  }
  for (const categoryAppId of budgets.keys()) if (!spent.has(categoryAppId)) spent.set(categoryAppId, 0);
  return [...spent]
    .map(([categoryAppId, value]) => ({ categoryAppId, spent: value, budget: budgets.get(categoryAppId) ?? null }))
    // early in a month most budgeted categories are still at zero: the larger budgets first
    .sort((a, b) => b.spent - a.spent || (b.budget ?? 0) - (a.budget ?? 0) || a.categoryAppId.localeCompare(b.categoryAppId));
}

export interface GroupSpend extends CategorySpend {
  /** What the group's total is made of, largest first: each child, and the group's own rows under its own id. */
  parts: CategorySpend[];
}

/**
 * The spending per category rolled up to each top-level category (a group, or a category without one),
 * largest first; a group's budget is its own and its children's together (owner, 2026-12-07).
 */
export function groupSpending(rows: CategorySpend[], parentOf: (categoryAppId: string) => string | null): GroupSpend[] {
  const groups = new Map<string, GroupSpend>();
  for (const row of rows) {
    const top = parentOf(row.categoryAppId) ?? row.categoryAppId;
    const group = groups.get(top) ?? { categoryAppId: top, spent: 0, budget: null, parts: [] };
    group.spent = roundMoney(group.spent + row.spent);
    if (row.budget !== null) group.budget = (group.budget ?? 0) + row.budget;
    group.parts.push(row);
    groups.set(top, group);
  }
  return [...groups.values()].sort(
    (a, b) => b.spent - a.spent || (b.budget ?? 0) - (a.budget ?? 0) || a.categoryAppId.localeCompare(b.categoryAppId),
  );
}

/** The month's budgets together: what they allow and what their categories spent. Null without budgets. */
export function budgetTotal(rows: CategorySpend[]): { budget: number; spent: number } | null {
  const budgeted = rows.filter((r) => r.budget !== null);
  if (budgeted.length === 0) return null;
  return { budget: budgeted.reduce((s, r) => s + r.budget!, 0), spent: budgeted.reduce((s, r) => s + r.spent, 0) };
}

export interface CardAccount {
  appId: string;
  name: string;
  type: string;
  active: boolean;
  dueDay: number | null;
  balance: number;
  balanceIdr: number | null;
}

export interface CardDue {
  appId: string;
  name: string;
  /** What the card owes, in IDR (a card's balance below zero). */
  owed: number;
  due: string;
  days: number;
}

/** What the active cards owe together, in IDR, with a due day or not (a card paid ahead owes nothing). */
export function cardsOwed(accounts: CardAccount[]): number {
  return accounts
    .filter((a) => a.active && a.type === "CREDIT_CARD" && a.balance < 0)
    .reduce((sum, a) => sum - (a.balanceIdr ?? 0), 0);
}

/** The next payment day of each active card that owes money, soonest first. A day the month lacks is its last. */
export function cardDues(accounts: CardAccount[], today: Date): CardDue[] {
  return accounts
    .filter((a) => a.active && a.type === "CREDIT_CARD" && a.dueDay !== null && a.balance < 0)
    .map((a) => {
      const due = nextDueDate(a.dueDay!, today);
      return { appId: a.appId, name: a.name, owed: -(a.balanceIdr ?? 0), due: toIsoDay(due), days: daysFrom(today, due) };
    })
    .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

export interface BillDue {
  appId: string;
  name: string;
  /** The bill's amount; a variable bill shows its latest payment when it has one. */
  amount: number;
  accountAppId: string;
  due: string;
  /** Days from today; below zero when overdue. */
  days: number;
  overdue: boolean;
  /** Overdue: how many periods are unpaid; `due` is the latest of them. 0 for a payment coming due. */
  missed: number;
}

/**
 * Bills overdue, once per bill however many periods it missed (the latest of them, with the count: a
 * bill whose payments stopped being linked would otherwise fill the list), and the next unpaid ones due
 * within `horizon` days (today included). Soonest first.
 */
export function billsDue(bills: Recurring[], payments: Ledger["payments"], today: Date, horizon = 7): BillDue[] {
  const out: BillDue[] = [];
  for (const bill of bills) {
    if (!bill.active) continue;
    const paid = (payments[bill.appId] ?? []).map((p) => ({ date: new Date(`${p.day}T00:00:00Z`), amount: p.amount }));
    const state = billState(
      { type: bill.type, interval: bill.interval, schedule: bill.schedule, startDate: bill.startDate, endDate: bill.endDate },
      paid,
      today,
    );
    const amount = bill.isVariable ? (state.lastPaidAmount ?? bill.amount) : bill.amount;
    const base = { appId: bill.appId, name: bill.name, amount, accountAppId: bill.accountAppId };
    const latest = state.overdue.at(-1);
    if (latest) out.push({ ...base, due: toIsoDay(latest.due), days: daysFrom(today, latest.due), overdue: true, missed: state.overdue.length });
    if (state.next && daysFrom(today, state.next.due) <= horizon) {
      out.push({ ...base, due: toIsoDay(state.next.due), days: daysFrom(today, state.next.due), overdue: false, missed: 0 });
    }
  }
  return out.sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

/** An important date within its reminder days, for a member it names (R4.1). */
export interface DateDue {
  dateAppId: string;
  name: string;
  due: string;
  days: number;
}

export type Attention =
  | { kind: "bill"; key: string; billAppId: string; name: string; amount: number; accountAppId: string; due: string; days: number; overdue: boolean; missed: number }
  | { kind: "card"; key: string; cardAppId: string; name: string; amount: number; due: string; days: number; overdue: false }
  | { kind: "service"; key: string; ruleAppId: string; name: string; due: string | null; days: number | null; overdue: boolean }
  | { kind: "date"; key: string; dateAppId: string; name: string; due: string; days: number; overdue: false }
  | { kind: "budget"; key: string; categoryAppId: string; spent: number; budget: number };

/** The reminder source behind a dated item, as its row is stored (features/reminders); none for a budget. */
export function reminderSource(item: Attention): { sourceType: "RECURRING" | "CARD_DUE" | "MAINTENANCE" | "IMPORTANT_DATE"; sourceId: string; dueDay: string } | null {
  if (item.kind === "bill") return { sourceType: "RECURRING", sourceId: item.billAppId, dueDay: item.due };
  if (item.kind === "card") return { sourceType: "CARD_DUE", sourceId: item.cardAppId, dueDay: item.due };
  if (item.kind === "date") return { sourceType: "IMPORTANT_DATE", sourceId: item.dateAppId, dueDay: item.due };
  if (item.kind === "service" && item.due) return { sourceType: "MAINTENANCE", sourceId: item.ruleAppId, dueDay: item.due };
  return null;
}

/**
 * The list with its reminder rows (R2.7). An item a member marked done is gone for everyone. A card the
 * job found paid is gone too: its balance alone cannot tell a paid statement. A bill's payment is read
 * live, so the job's "done" never hides one.
 */
export function withReminders<T extends Attention>(
  items: T[],
  stateOf: (source: NonNullable<ReturnType<typeof reminderSource>>) => { id: string; done: boolean; byMember: boolean; read: boolean } | undefined,
): (T & { reminder?: { id: string; unread: boolean } })[] {
  return items.flatMap((item) => {
    const source = reminderSource(item);
    const state = source ? stateOf(source) : undefined;
    if (!state) return [item];
    if (state.done && (state.byMember || item.kind === "card")) return [];
    // a row already done has nothing left to mark
    return [state.done ? item : { ...item, reminder: { id: state.id, unread: !state.read } }];
  });
}

/** Where an item sits in the inbox (10: 3.3 #10); budgets have no date, so their own group. */
export function dueGroup(item: { kind: string; days?: number; overdue?: boolean }): "overdue" | "today" | "week" | "budgets" {
  if (item.kind === "budget" || item.days === undefined) return "budgets";
  return item.overdue ? "overdue" : item.days <= 0 ? "today" : "week";
}

/** What needs a look, worst first: overdue bills, then bills and card payments by due day, then budgets gone over. */
export function attention(bills: BillDue[], cards: CardDue[], spending: CategorySpend[], horizon = 7, services: ServiceDue[] = [], dates: DateDue[] = []): Attention[] {
  const dated: Attention[] = [
    ...bills.map((b) => ({ kind: "bill" as const, key: `bill-${b.appId}-${b.due}`, billAppId: b.appId, name: b.name, amount: b.amount, accountAppId: b.accountAppId, due: b.due, days: b.days, overdue: b.overdue, missed: b.missed })),
    ...cards
      .filter((c) => c.days <= horizon)
      .map((c) => ({ kind: "card" as const, key: `card-${c.appId}`, cardAppId: c.appId, name: c.name, amount: c.owed, due: c.due, days: c.days, overdue: false as const })),
    // due by the odometer alone: today, as there is no date to wait for
    ...dates.map((d) => ({ kind: "date" as const, key: `date-${d.dateAppId}`, ...d, overdue: false as const })),
    ...services.map((s) => ({ kind: "service" as const, key: `service-${s.ruleAppId}`, ...s, days: s.days ?? 0 })),
  ].sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.days ?? 0) - (b.days ?? 0));
  const over: Attention[] = spending
    .filter((s) => s.budget !== null && s.spent > s.budget)
    .map((s) => ({ kind: "budget" as const, key: `budget-${s.categoryAppId}`, categoryAppId: s.categoryAppId, spent: s.spent, budget: s.budget! }));
  return [...dated, ...over];
}

export interface TreemapBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A box per value inside one rectangle, its area the value's share, kept as close to square as the values
 * allow (squarified treemap). `ratio` is the rectangle's width over its height. Boxes are in percent of
 * the rectangle, in the order of the values; a value of zero or less gets an empty box. `minShare` is the
 * least share of the total a value is drawn with, so a small one still has a tile to see and tap.
 */
export function treemap(values: number[], ratio: number, minShare = 0): TreemapBox[] {
  const boxes = values.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  const order = values.map((_, i) => i).filter((i) => values[i]! > 0).sort((a, b) => values[b]! - values[a]!);
  const floor = order.reduce((sum, i) => sum + values[i]!, 0) * minShare;
  const size = (i: number) => Math.max(values[i]!, floor);
  const total = order.reduce((sum, i) => sum + size(i), 0);
  // the rectangle is `ratio` wide and 1 high, so the areas add up to `ratio`
  const area = (i: number) => (size(i) / total) * ratio;
  const free = { x: 0, y: 0, width: ratio, height: 1 };
  let next = 0;
  while (next < order.length) {
    const side = Math.min(free.width, free.height);
    // how far the row's least square box is from a square: 1 is a square
    const worst = (row: number[]) => {
      const sum = row.reduce((s, i) => s + area(i), 0);
      return Math.max(...row.map((i) => Math.max((side * side * area(i)) / (sum * sum), (sum * sum) / (side * side * area(i)))));
    };
    const row = [order[next++]!];
    while (next < order.length && worst([...row, order[next]!]) <= worst(row)) row.push(order[next++]!);
    const thickness = row.reduce((s, i) => s + area(i), 0) / side;
    const column = free.width >= free.height;
    let offset = 0;
    for (const i of row) {
      const length = area(i) / thickness;
      const box = column
        ? { x: free.x, y: free.y + offset, width: thickness, height: length }
        : { x: free.x + offset, y: free.y, width: length, height: thickness };
      boxes[i] = { x: (box.x / ratio) * 100, y: box.y * 100, width: (box.width / ratio) * 100, height: box.height * 100 };
      offset += length;
    }
    if (column) {
      free.x += thickness;
      free.width -= thickness;
    } else {
      free.y += thickness;
      free.height -= thickness;
    }
  }
  return boxes;
}
