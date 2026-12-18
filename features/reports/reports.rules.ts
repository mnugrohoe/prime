// The Reports page's numbers (R4.4, R4.5; docs/02-DESIGN.md §3.17), from the rows of a window of months. Pure.
// Income and expense count only categories in reports: an opening balance, transfers and office funds stay out;
// reconcile adjustments and loan rows count (docs/01-PRD.md R4.4). Everything is in IDR at today's rates.

export const reportTabs = ["cashflow", "categories", "accounts", "events", "wealth"] as const;
export type ReportTab = (typeof reportTabs)[number];

export function parseTab(text: string | undefined): ReportTab {
  return reportTabs.includes(text as ReportTab) ? (text as ReportTab) : "cashflow";
}

/** The tabs a PDF holds: `all` is every tab in order (owner 2026-12-18), anything else the one tab. */
export function pdfTabs(text: string | undefined): ReportTab[] {
  return text === "all" ? [...reportTabs] : [parseTab(text)];
}

/** One row as the report reads it. */
export interface ReportInput {
  day: string;
  accountAppId: string;
  categoryAppId: string;
  analyticsAccountAppId: string | null;
  person: string;
  amount: number;
}

/** A row that counts, in IDR, with its month. */
export interface Fact {
  month: string;
  categoryAppId: string;
  accountAppId: string;
  analyticsAccountAppId: string | null;
  income: boolean;
  idr: number;
}

export interface FactRules {
  typeOf: (categoryAppId: string) => string | undefined;
  inReports: (categoryAppId: string) => boolean | undefined;
  /** IDR on an account, or null for a currency without a rate (the row stays out). */
  toIdr: (accountAppId: string, amount: number) => number | null;
  /** Only this member's rows; null for everyone. */
  person: string | null;
}

/** The rows that count in reports. */
export function reportFacts(rows: ReportInput[], rules: FactRules): Fact[] {
  return rows.flatMap((row) => {
    const type = rules.typeOf(row.categoryAppId);
    if (type !== "INCOME" && type !== "EXPENSE") return [];
    if (rules.inReports(row.categoryAppId) === false) return [];
    if (rules.person && row.person !== rules.person) return [];
    const idr = rules.toIdr(row.accountAppId, row.amount);
    if (idr === null) return [];
    return [{ month: row.day.slice(0, 7), categoryAppId: row.categoryAppId, accountAppId: row.accountAppId, analyticsAccountAppId: row.analyticsAccountAppId, income: type === "INCOME", idr }];
  });
}

export interface Totals {
  income: number;
  expense: number;
  net: number;
}

const round = (n: number) => Math.round(n);
const totalsOf = (income: number, expense: number): Totals => ({ income: round(income), expense: round(expense), net: round(income - expense) });

/** `count` months ending at `last`, oldest first. */
export function monthsUpTo(last: string, count: number): string[] {
  const [year, month] = last.split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const n = year * 12 + (month - 1) - (count - 1 - i);
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
  });
}

/** Income, expense and net by month. */
export function cashFlow(facts: Fact[], months: string[]): (Totals & { month: string })[] {
  const sums = new Map(months.map((m) => [m, { income: 0, expense: 0 }]));
  for (const fact of facts) {
    const sum = sums.get(fact.month);
    if (sum) sum[fact.income ? "income" : "expense"] += fact.idr;
  }
  return months.map((month) => ({ month, ...totalsOf(sums.get(month)!.income, sums.get(month)!.expense) }));
}

export interface CategoryLine {
  /** The top-level category: a group holds its subcategories. */
  categoryAppId: string;
  amount: number;
  previous: number;
  /** Expense only: the month's budget for the group (its own, else its subcategories' together), or null. */
  budget: number | null;
}

/**
 * Income and expense by top-level category for `month`, against `previous` (the month comparison) and, for
 * expense, the month's budgets. Largest first; a line with nothing in either month is left out.
 */
export function categoryReport(
  facts: Fact[],
  month: string,
  previous: string,
  parentOf: (categoryAppId: string) => string | null,
  budgets: Map<string, number>,
): { income: CategoryLine[]; expense: CategoryLine[] } {
  const groupOf = (id: string) => parentOf(id) ?? id;
  const lines = { income: new Map<string, { amount: number; previous: number }>(), expense: new Map<string, { amount: number; previous: number }>() };
  for (const fact of facts) {
    if (fact.month !== month && fact.month !== previous) continue;
    const side = lines[fact.income ? "income" : "expense"];
    const line = side.get(groupOf(fact.categoryAppId)) ?? { amount: 0, previous: 0 };
    line[fact.month === month ? "amount" : "previous"] += fact.idr;
    side.set(groupOf(fact.categoryAppId), line);
  }
  const groupBudget = new Map<string, number>();
  for (const [id, amount] of budgets) if (parentOf(id) !== null && !budgets.has(parentOf(id)!)) groupBudget.set(parentOf(id)!, (groupBudget.get(parentOf(id)!) ?? 0) + amount);
  for (const [id, amount] of budgets) if (parentOf(id) === null) groupBudget.set(id, amount);
  // a budgeted group with nothing spent still shows, so the budget is seen
  for (const id of groupBudget.keys()) if (!lines.expense.has(id)) lines.expense.set(id, { amount: 0, previous: 0 });
  const finish = (side: Map<string, { amount: number; previous: number }>, withBudget: boolean): CategoryLine[] =>
    [...side]
      .map(([categoryAppId, v]) => ({ categoryAppId, amount: round(v.amount), previous: round(v.previous), budget: withBudget ? (groupBudget.get(categoryAppId) ?? null) : null }))
      .filter((l) => l.amount !== 0 || l.previous !== 0 || l.budget !== null)
      .sort((a, b) => b.amount - a.amount || b.previous - a.previous || a.categoryAppId.localeCompare(b.categoryAppId));
  return { income: finish(lines.income, false), expense: finish(lines.expense, true) };
}

/** Income and expense of each account in `month`, the busiest first. */
export function accountReport(facts: Fact[], month: string): (Totals & { accountAppId: string })[] {
  const sums = new Map<string, { income: number; expense: number }>();
  for (const fact of facts) {
    if (fact.month !== month) continue;
    const sum = sums.get(fact.accountAppId) ?? { income: 0, expense: 0 };
    sum[fact.income ? "income" : "expense"] += fact.idr;
    sums.set(fact.accountAppId, sum);
  }
  return [...sums]
    .map(([accountAppId, s]) => ({ accountAppId, ...totalsOf(s.income, s.expense) }))
    .sort((a, b) => b.income + b.expense - (a.income + a.expense) || a.accountAppId.localeCompare(b.accountAppId));
}

/**
 * What each analytics account (an event such as a trip) cost: spending less money back, in `month` and over
 * the whole window. Events with nothing in the window are left out; the largest in the window first.
 */
export function eventReport(facts: Fact[], month: string): { analyticsAccountAppId: string; month: number; window: number }[] {
  const sums = new Map<string, { month: number; window: number }>();
  for (const fact of facts) {
    if (!fact.analyticsAccountAppId) continue;
    const sum = sums.get(fact.analyticsAccountAppId) ?? { month: 0, window: 0 };
    const cost = fact.income ? -fact.idr : fact.idr;
    sum.window += cost;
    if (fact.month === month) sum.month += cost;
    sums.set(fact.analyticsAccountAppId, sum);
  }
  return [...sums]
    .map(([analyticsAccountAppId, s]) => ({ analyticsAccountAppId, month: round(s.month), window: round(s.window) }))
    .filter((e) => e.window !== 0 || e.month !== 0)
    .sort((a, b) => b.window - a.window || a.analyticsAccountAppId.localeCompare(b.analyticsAccountAppId));
}

/** The part of a debt-net-by-day map up to and including `day`. */
export function netUpTo(byDay: Map<string, number>, day: string): number {
  let sum = 0;
  for (const [d, v] of byDay) if (d <= day) sum += v;
  return sum;
}

/** The last day of a month. */
export function monthEnd(month: string): string {
  const [year, m] = month.split("-").map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(year, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

/**
 * Each account's part of wealth up to `upTo` (its rows that count towards wealth, office funds left out), in IDR
 * at today's rates; an account at zero or without a rate is left out. Largest first.
 */
export function wealthByAccount(
  flows: Record<string, Record<string, { wealth: number }>>,
  toIdr: (accountAppId: string, amount: number) => number | null,
  upTo: string,
): { accountAppId: string; value: number }[] {
  const sums = new Map<string, number>();
  for (const [month, byAccount] of Object.entries(flows)) {
    if (month > upTo) continue;
    for (const [accountAppId, flow] of Object.entries(byAccount)) sums.set(accountAppId, (sums.get(accountAppId) ?? 0) + flow.wealth);
  }
  return [...sums]
    .flatMap(([accountAppId, native]) => {
      const value = toIdr(accountAppId, native);
      return value === null || round(value) === 0 ? [] : [{ accountAppId, value: round(value) }];
    })
    .sort((a, b) => b.value - a.value || a.accountAppId.localeCompare(b.accountAppId));
}
