import "server-only";
import { idrOnAccount, listAccounts, liveWealth } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import { listBudgets } from "@/features/budgets";
import { listCategories } from "@/features/categories";
import { budgetsFor } from "@/features/dashboard";
import { debtNetByDay, listDebts } from "@/features/debts";
import { getRates } from "@/features/exchange-rates";
import { getLedger, reportRows } from "@/features/transactions";
import { persons, type Person } from "@/lib/domain";
import {
  accountReport,
  cashFlow,
  categoryReport,
  eventReport,
  monthEnd,
  monthsUpTo,
  netUpTo,
  reportFacts,
  wealthByAccount,
} from "./reports.rules";

// One month's report, read once for the page and its PDF (R4.4 to R4.6): names looked up and every amount in IDR,
// so it can cross to the browser or into the PDF as it is.

/** Months in the charts and tables: the month shown and the eleven before it. */
export const WINDOW = 12;

export function parsePerson(text: string | undefined): Person | null {
  return persons.includes(text as Person) ? (text as Person) : null;
}

export async function loadReport(month: string, person: Person | null, today: string) {
  const months = monthsUpTo(month, WINDOW);
  const previous = months.at(-2)!;
  const [rows, categories, accounts, rates, budgets, events, ledger, debts] = await Promise.all([
    reportRows(new Date(`${months[0]}-01T00:00:00Z`), new Date(`${monthEnd(month)}T00:00:00Z`)),
    listCategories(),
    listAccounts(),
    getRates(),
    listBudgets(),
    listAnalyticsAccounts(),
    getLedger(),
    listDebts(),
  ]);
  const category = new Map(categories.map((c) => [c.appId, c]));
  const accountName = new Map(accounts.map((a) => [a.appId, a.name]));
  const toIdr = idrOnAccount(accounts, rates);
  const facts = reportFacts(rows, {
    typeOf: (id) => category.get(id)?.type,
    inReports: (id) => category.get(id)?.inReports,
    toIdr,
    person,
  });
  const parentOf = (id: string) => {
    const parent = category.get(id)?.parentAppId;
    return parent && category.has(parent) ? parent : null;
  };
  const named = <T extends { categoryAppId: string }>(line: T) => ({ ...line, name: category.get(line.categoryAppId)?.name ?? "?" });
  const sides = categoryReport(facts, month, previous, parentOf, budgetsFor(budgets, new Date(`${month}-01T00:00:00Z`)));
  const series = cashFlow(facts, months);

  // wealth at each month's end: the rows that count towards it up to then, and the debts open on that day (Q65)
  const debtByDay = debtNetByDay(debts, ledger.debts, toIdr, today);
  const wealthAt = (m: string) => liveWealth(ledger.flows, accounts, rates, m, netUpTo(debtByDay, monthEnd(m) < today ? monthEnd(m) : today));
  const wealthSeries = months.map((m) => ({ month: m, value: wealthAt(m) }));
  const eventName = new Map(events.map((e) => [e.appId, e]));

  return {
    month,
    previous,
    months,
    person,
    cashflow: { totals: series.at(-1)!, series },
    categories: { income: sides.income.map(named), expense: sides.expense.map(named) },
    accounts: accountReport(facts, month).map((line) => ({ ...line, name: accountName.get(line.accountAppId) ?? "?" })),
    events: eventReport(facts, month).map((line) => ({ ...line, name: eventName.get(line.analyticsAccountAppId)?.name ?? "?", budget: eventName.get(line.analyticsAccountAppId)?.budgetIdr ?? null })),
    wealth: {
      value: wealthSeries.at(-1)!.value,
      series: wealthSeries,
      debts: Math.round(netUpTo(debtByDay, monthEnd(month) < today ? monthEnd(month) : today)),
      byAccount: wealthByAccount(ledger.flows, toIdr, month).map((line) => ({ ...line, name: accountName.get(line.accountAppId) ?? "?" })),
    },
    /** Some account is not in rupiah, so today's rate is used. */
    foreign: accounts.some((a) => a.currency !== "IDR"),
  };
}

export type Report = Awaited<ReturnType<typeof loadReport>>;
