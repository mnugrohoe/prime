import { signOf, type Currency, type TransactionType } from "@/lib/domain";
import { roundMoney, toIdr } from "@/lib/money";
import type { MonthFlow } from "@/features/transactions";
import type { DayRange } from "@/components/date-range.rules";

// Balance and wealth over time for the accounts pages (R4.5 early part, owner request 2026-12-06).
// The midnight job works the days out from every row and stores them in Supabase (account_day,
// wealth_day, migration 0013); a page reads them and adds today from the live ledger. Pure: no I/O.
// Days are "YYYY-MM-DD", months "YYYY-MM".

const DAY_MS = 86_400_000;

/** One account at the end of a day that had rows on it. Amounts in the account currency. */
export interface AccountDay {
  account_app_id: string;
  day: string;
  balance: number;
  /** The running sum of the rows that count towards wealth. */
  wealth: number;
}

/** Wealth at the end of a day, in IDR at the rates of the job's run. */
export interface WealthDay {
  day: string;
  value_idr: number;
}

export interface HistoryRow {
  date: Date;
  account_app_id: string;
  category_app_id: string;
  amount: number;
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * Every account's balance at the end of each day it had rows, and wealth at the end of every day from
 * the first row to `today` (docs/01-PRD.md Q65): the rows of categories that count towards wealth, in
 * every account, active or not, at today's rates. Signs as in the balance: an unknown category is an
 * expense and counts towards wealth. An account whose currency has no rate stays out of wealth, as it
 * does in the page total. `debtNet` holds what open debts add to wealth on each day they moved, in IDR
 * (features/debts debtNetByDay, Q65): borrowed money is taken off, lent money added. Rows dated after
 * `today` are left out.
 */
export function dailyHistory(
  rows: HistoryRow[],
  typeOf: (categoryAppId: string) => TransactionType | undefined,
  inWealth: (categoryAppId: string) => boolean | undefined,
  accounts: { appId: string; currency: Currency }[],
  rates: Record<string, number>,
  today: string,
  debtNet: Map<string, number> = new Map(),
): { accountDays: AccountDay[]; wealthDays: WealthDay[] } {
  const currency = new Map(accounts.map((a) => [a.appId, a.currency]));
  // day → account → change of the balance and of wealth that day
  const byDay = new Map<string, Map<string, { net: number; wealth: number }>>();
  for (const row of rows) {
    const day = row.date.toISOString().slice(0, 10);
    if (day > today) continue;
    const type = typeOf(row.category_app_id);
    const signed = (type ? signOf(type) : -1) * row.amount;
    const ofDay = byDay.get(day) ?? new Map<string, { net: number; wealth: number }>();
    byDay.set(day, ofDay);
    const change = ofDay.get(row.account_app_id) ?? { net: 0, wealth: 0 };
    ofDay.set(row.account_app_id, change);
    change.net += signed;
    if (inWealth(row.category_app_id) ?? true) change.wealth += signed;
  }
  const days = [...new Set([...byDay.keys(), ...[...debtNet.keys()].filter((d) => d <= today)])].sort();
  if (days.length === 0) return { accountDays: [], wealthDays: [] };

  const balances = new Map<string, { balance: number; wealth: number }>();
  const accountDays: AccountDay[] = [];
  const wealthDays: WealthDay[] = [];
  let wealthIdr = 0;
  for (let day = days[0]!; day <= today; day = addDays(day, 1)) {
    for (const [appId, change] of byDay.get(day) ?? []) {
      const running = balances.get(appId) ?? { balance: 0, wealth: 0 };
      balances.set(appId, running);
      running.balance += change.net;
      running.wealth += change.wealth;
      // an account the list does not know (deleted) is kept in IDR, as the sheet would show it
      const curr = currency.get(appId) ?? "IDR";
      const rate = curr === "IDR" ? 1 : rates[curr];
      if (rate !== undefined) wealthIdr += toIdr(change.wealth, curr, rate);
      accountDays.push({
        account_app_id: appId,
        day,
        balance: roundMoney(running.balance),
        wealth: roundMoney(running.wealth),
      });
    }
    wealthIdr += debtNet.get(day) ?? 0;
    wealthDays.push({ day, value_idr: roundMoney(wealthIdr) });
  }
  return { accountDays, wealthDays };
}

/** A daily series as its first day and one value a day, the shape a chart gets. */
export interface Series {
  start: string;
  values: number[];
}

/**
 * Fills the stored days of one account into one value a day up to yesterday, then today's live value.
 * Null when there is nothing before today and nothing today.
 */
export function accountSeries(stored: { day: string; balance: number }[], today: string, live: number): Series | null {
  const before = stored.filter((d) => d.day < today).sort((a, b) => a.day.localeCompare(b.day));
  if (before.length === 0) return { start: today, values: [live] };
  const values: number[] = [];
  let i = 0;
  let value = 0;
  for (let day = before[0]!.day; day < today; day = addDays(day, 1)) {
    while (i < before.length && before[i]!.day === day) value = before[i++]!.balance;
    values.push(value);
  }
  values.push(live);
  return { start: before[0]!.day, values };
}

/** The stored wealth days before today, gaps filled with the day before, then today's live value. */
export function wealthSeries(stored: WealthDay[], today: string, live: number): Series {
  const before = stored.filter((d) => d.day < today).sort((a, b) => a.day.localeCompare(b.day));
  if (before.length === 0) return { start: today, values: [live] };
  const byDay = new Map(before.map((d) => [d.day, d.value_idr]));
  const values: number[] = [];
  let value = 0;
  for (let day = before[0]!.day; day < today; day = addDays(day, 1)) {
    value = byDay.get(day) ?? value;
    values.push(value);
  }
  values.push(live);
  return { start: before[0]!.day, values };
}

/**
 * Wealth now, from the ledger's flows of every month up to `upTo`: the live end of the wealth chart.
 * `debtNet` is what open debts add (features/debts openDebtNet, Q65), already in IDR.
 */
export function liveWealth(
  flows: Record<string, Record<string, MonthFlow>>,
  accounts: { appId: string; currency: Currency }[],
  rates: Record<string, number>,
  upTo: string,
  debtNet = 0,
): number {
  const currency = new Map(accounts.map((a) => [a.appId, a.currency]));
  let total = 0;
  for (const [month, byAccount] of Object.entries(flows)) {
    if (month > upTo) continue;
    for (const [appId, flow] of Object.entries(byAccount)) {
      const curr = currency.get(appId) ?? "IDR";
      const rate = curr === "IDR" ? 1 : rates[curr];
      if (rate !== undefined) total += toIdr(flow.wealth, curr, rate);
    }
  }
  return roundMoney(total + debtNet);
}

export const ranges = ["1m", "3m", "6m", "1y", "all"] as const;
export type Range = (typeof ranges)[number];

const rangeDays: Record<Exclude<Range, "all">, number> = { "1m": 30, "3m": 91, "6m": 182, "1y": 365 };

/**
 * The points of one range, at most about `max` of them: a long range keeps the last day of every
 * step (a week, a month) so the line still ends on the range's last value. A picked range keeps the
 * days the history has inside it.
 */
export function rangePoints(series: Series, range: Range | DayRange, max = 120): { day: string; value: number }[] {
  const all = series.values.map((value, i) => ({ day: addDays(series.start, i), value }));
  const shown =
    typeof range === "object"
      ? all.filter((p) => p.day >= range.from && p.day <= range.to)
      : range === "all"
        ? all
        : all.slice(-(rangeDays[range] + 1));
  if (shown.length <= max) return shown;
  const step = Math.ceil(shown.length / max);
  // count back from today so the last point is always today
  return shown.filter((_, i) => (shown.length - 1 - i) % step === 0);
}

/** The ranges worth offering: each one shorter than the history, then All. */
export function usefulRanges(series: Series): Range[] {
  const length = series.values.length - 1;
  return [...(Object.keys(rangeDays) as Exclude<Range, "all">[]).filter((r) => rangeDays[r] < length), "all"];
}

/** Money in and out of one account for the last `count` months up to `upTo`, oldest first. */
export function monthFlows(
  flows: Record<string, Record<string, MonthFlow>>,
  appId: string,
  upTo: string,
  count: number,
): { month: string; in: number; out: number; gain: number }[] {
  const [year, month] = upTo.split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    const key = d.toISOString().slice(0, 7);
    const flow = flows[key]?.[appId];
    return { month: key, in: flow?.in ?? 0, out: flow?.out ?? 0, gain: flow?.gain ?? 0 };
  });
}

export interface Share {
  appId: string;
  name: string;
  /** IDR at today's rate. */
  value: number;
  /** Of the positive total, 0 to 1. */
  share: number;
}

/**
 * Where the money is: the accounts with a positive balance, largest first, the first `limit` by name
 * and the rest as one sum; and what the accounts below zero (mostly cards) add up to.
 */
export function shares(
  accounts: { appId: string; name: string; balanceIdr: number | null }[],
  limit: number,
): { top: Share[]; other: { count: number; value: number; share: number } | null; belowZero: number } {
  const positive = accounts
    .filter((a) => (a.balanceIdr ?? 0) > 0)
    .sort((a, b) => b.balanceIdr! - a.balanceIdr! || a.name.localeCompare(b.name));
  const total = positive.reduce((sum, a) => sum + a.balanceIdr!, 0);
  const belowZero = accounts.reduce((sum, a) => sum + Math.min(a.balanceIdr ?? 0, 0), 0);
  const top = positive.slice(0, limit).map((a) => ({ appId: a.appId, name: a.name, value: a.balanceIdr!, share: a.balanceIdr! / total }));
  const rest = positive.slice(limit);
  const otherValue = rest.reduce((sum, a) => sum + a.balanceIdr!, 0);
  return {
    top,
    other: rest.length > 0 ? { count: rest.length, value: otherValue, share: otherValue / total } : null,
    belowZero,
  };
}

/**
 * An amount on an account in IDR at today's rates, for the debt netting (Q65): an unknown account counts as
 * IDR, as in the history; a currency without a rate gives null and stays out, as its account does.
 */
export function idrOnAccount(accounts: { appId: string; currency: Currency }[], rates: Record<string, number>) {
  const currency = new Map(accounts.map((a) => [a.appId, a.currency]));
  return (accountAppId: string | null, amount: number): number | null => {
    const curr = (accountAppId && currency.get(accountAppId)) || "IDR";
    const rate = curr === "IDR" ? 1 : rates[curr];
    return rate === undefined ? null : toIdr(amount, curr, rate);
  };
}
