import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { categoryIcon, listCategories, treeOrder } from "@/features/categories";
import { budgetsFor, spendingThisMonth } from "@/features/dashboard";
import { getRates } from "@/features/exchange-rates";
import { getLedger } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { toIsoDay, todayIn } from "@/lib/dates";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { NumberFormat } from "@/lib/money";
import { BudgetBoard } from "./budget-board";
import { listBudgets } from "./budget.queries";
import { budgetMonth, parseMonth, shiftMonthKey } from "./budget.rules";

// Budget (R4, docs/02-DESIGN.md §3.16): one month at a time, `?month=yyyy-MM`, this month by default.
// Each budgeted category with what it spent of its budget, then the budget lines that set them.

export async function generateMetadata(): Promise<Metadata> {
  const { budget } = await getMessages();
  return { title: budget.title };
}

export async function BudgetScreen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireSession();
  const [messages, locale, own, budgets, ledger, accounts, rates, categories, query] = await Promise.all([
    getMessages(),
    getLocale(),
    findUserSettings(user.id),
    listBudgets(),
    getLedger(),
    listAccounts(),
    getRates(),
    listCategories(),
    searchParams,
  ]);
  const today = todayIn(user.timezone);
  const todayKey = toIsoDay(today).slice(0, 7);
  const picked = parseMonth(typeof query.month === "string" ? query.month : undefined);
  const monthKey = picked ? `${picked.year}-${String(picked.month).padStart(2, "0")}` : todayKey;
  const monthStart = new Date(`${monthKey}-01T00:00:00Z`);

  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const toIdr = (accountAppId: string, amount: number) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    if (currency === "IDR") return amount;
    const rate = rates[currency];
    return rate === undefined ? null : amount * rate;
  };
  const byId = new Map(categories.map((c) => [c.appId, c]));
  const parentOf = (id: string) => {
    const parent = byId.get(id)?.parentAppId;
    return parent && byId.has(parent) ? parent : null;
  };
  const spent = new Map(spendingThisMonth(ledger.spending, new Map(), toIdr, monthStart).map((r) => [r.categoryAppId, r.spent]));
  const rows = budgetMonth(budgetsFor(budgets, monthStart), spent, parentOf).map((row) => ({
    ...row,
    name: byId.get(row.categoryAppId)?.name ?? "?",
    icon: byId.has(row.categoryAppId) ? categoryIcon(byId.get(row.categoryAppId)!) : "tag",
    isGroup: categories.some((c) => c.parentAppId === row.categoryAppId),
    categoryIds: [row.categoryAppId, ...categories.filter((c) => c.parentAppId === row.categoryAppId).map((c) => c.appId)],
  }));
  // the Graph mode: the six months up to the one shown, budgeted spending against the budgets
  const history = Array.from({ length: 6 }, (_, i) => shiftMonthKey(monthKey, i - 5)).map((key) => {
    const start = new Date(`${key}-01T00:00:00Z`);
    const ofMonth = new Map(spendingThisMonth(ledger.spending, new Map(), toIdr, start).map((r) => [r.categoryAppId, r.spent]));
    const lines = budgetMonth(budgetsFor(budgets, start), ofMonth, parentOf);
    return { month: key, in: lines.reduce((sum, r) => sum + r.budget, 0), out: lines.reduce((sum, r) => sum + r.spent, 0) };
  });
  const inLine = new Set(budgets.map((b) => b.categoryAppId));
  const lines = budgets
    .map((b) => ({
      appId: b.appId,
      categoryAppId: b.categoryAppId,
      name: byId.get(b.categoryAppId)?.name ?? "?",
      amountIdr: b.amountIdr,
      start: toIsoDay(b.startDate),
      end: b.endDate ? toIsoDay(b.endDate) : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.start.localeCompare(b.start));
  // a budget is for spending: expense categories, groups too (their budget covers the children)
  const choices = treeOrder(categories.filter((c) => c.type === "EXPENSE" && (c.active || inLine.has(c.appId)))).map((c) => ({
    appId: c.appId,
    name: c.name,
    parent: c.parentAppId ? (byId.get(c.parentAppId)?.name ?? null) : null,
  }));

  return (
    <BudgetBoard
      monthKey={monthKey}
      todayKey={todayKey}
      day={today.getUTCDate()}
      rows={rows}
      lines={lines}
      categories={choices}
      format={(own?.numberFormat ?? "id") as NumberFormat}
      locale={intlLocales[locale]}
      path={localizePath(locale, "/budget")}
      transactionsPath={localizePath(locale, "/transactions")}
      history={history}
      text={{ views: messages.common.views, charts: messages.accounts.charts, t: messages.budget, common: messages.common, errors: messages.errors }}
    />
  );
}
