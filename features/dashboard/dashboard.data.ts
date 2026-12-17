import { listImportantDates, nextOccurrence } from "@/features/important-dates";
import { debtProgress, listDebts } from "@/features/debts";
import { listTodos } from "@/features/todos";
import { readChanges } from "@/lib/change-log";
import { dueText } from "@/features/maintenance";
import { activity, overview } from "./dashboard.overview";
import { listFuelLogs } from "@/features/fuel";
import { recordLog } from "@/lib/app-log";
import { keyOf, reminderStates, type ReminderState } from "@/features/reminders";
import { monthRange, toIsoDay, todayIn } from "@/lib/dates";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";
import { requireSession } from "@/features/auth";
import { listAccountsWithBalances } from "@/features/accounts";
import { categoryIcon, listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { getLedger, listLatestEntries, loadLookups, transactionsText } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { getSyncStatus, syncNotice, type SyncNotice } from "@/features/sync";
import { canAccess } from "@/lib/roles";
import { listBudgets } from "@/features/budgets";
import { listAssets } from "@/features/assets";
import { listMaintenanceLogs, listMaintenanceRules, serviceDues, standings } from "@/features/maintenance";
import { listRecurring, type Recurring } from "@/features/recurring";
import { readWealthDays } from "@/features/accounts/account-history.queries";
import { liveWealth, wealthSeries } from "@/features/accounts/account-history.rules";
import {
  attention,
  reminderSource,
  withReminders,
  billsDue,
  budgetTotal,
  budgetsFor,
  cardDues,
  cardsOwed,
  cashFlow,
  monthEnds,
  runningNet,
  spendingThisMonth,
  groupSpending,
  wealthTrend,
  type ToIdr,
} from "./dashboard.rules";
import { dateDues } from "./dashboard.dates";
import type { AttentionItem, SpendRow } from "./dashboard-cards";

// Home's data (R1.9), read once for both the phone and the desktop layout (DESIGN.md §5): this
// month's income and expense, the active accounts and the latest entries, all from cached rows; for
// Admins, a notice when the sync with the spreadsheets needs them (features/sync/sync.rules.ts).
// Owner 2026-12-07, more cards: net worth, card payments, bills and budgets as stat tiles, the months
// of cash flow, this month's spending by category, and what needs attention (dashboard.rules.ts).

const RECENT = 6;
/** Months the cash flow chart can show; it shows as many as its width holds. */
const FLOW_MONTHS = 12;
/** Bills and card payments this many days ahead count as due soon. */
const SOON_DAYS = 7;

export async function loadDashboard() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [accounts, categories, ledger, rates, recent, sync, billRows, budgets, wealthDays, lookups, rules, logs, assets, fills, importantDates, debts, todos, changes] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    getLedger(),
    getRates(),
    listLatestEntries(RECENT * 3),
    // a failed status read hides the notice; Settings → Spreadsheets still shows the state
    canAccess(user.role, "admin") ? getSyncStatus().catch(() => null) : null,
    listRecurring(),
    listBudgets(),
    readWealthDays(),
    // the entry form opens on Home itself (owner 2026-12-09), so it has what it looks up at hand
    loadLookups(user),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listFuelLogs(),
    listImportantDates(),
    listDebts(),
    listTodos(),
    // the household's latest changes for Home's activity; none when the history cannot be read
    readChanges(40).catch(() => null),
  ]);
  const format = (settings?.numberFormat ?? "id") as NumberFormat;
  const today = todayIn(user.timezone);

  // this month's income and expense in IDR; transfers and office rows are not spending (Q59)
  // (the ledger keeps the month totals per account in the account currency)
  const category = new Map(categories.map((c) => [c.appId, c]));
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const billById = new Map(billRows.map((b) => [b.appId, b]));
  const toIdr = (accountAppId: string, amount: number) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    return amount * (currency === "IDR" ? 1 : (rates[currency] ?? 0));
  };
  const toIdrOrNull: ToIdr = (accountAppId, amount) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    if (currency === "IDR") return amount;
    const rate = rates[currency];
    return rate === undefined ? null : amount * rate;
  };
  let income = 0;
  let expense = 0;
  const month = ledger.months[monthRange(today).start.toISOString().slice(0, 7)] ?? {};
  for (const [accountAppId, sums] of Object.entries(month)) {
    income += toIdr(accountAppId, sums.income);
    expense += toIdr(accountAppId, sums.expense);
  }

  const active = accounts.filter((a) => a.active).sort((a, b) => (b.balanceIdr ?? 0) - (a.balanceIdr ?? 0));
  // a transfer or split shows once, as its first leg, as in the list
  const seen = new Set<string>();
  const latest = recent
    .filter((entry) => {
      if (!entry.groupId) return true;
      if (seen.has(entry.groupId)) return false;
      seen.add(entry.groupId);
      return true;
    })
    .slice(0, RECENT)
    .map((entry) => ({
      entry,
      categoryName: category.get(entry.categoryAppId)?.name ?? "?",
      type: category.get(entry.categoryAppId)?.type,
      currency: currencyOf.get(entry.accountAppId) ?? "IDR",
      accountName: accounts.find((a) => a.appId === entry.accountAppId)?.name ?? "",
    }));

  const todayIso = toIsoDay(today);
  const wealthNow = liveWealth(ledger.flows, accounts, rates, todayIso.slice(0, 7));
  const series = wealthDays ? wealthSeries(wealthDays, todayIso, wealthNow) : null;
  const spending = spendingThisMonth(ledger.spending, budgetsFor(budgets, today), toIdrOrNull, today);
  const bills = billsDue(billRows, ledger.payments, today, SOON_DAYS);
  const cards = cardDues(accounts, today);
  // last month's end, for the change this month
  const ends = series ? monthEnds(series, today, 2) : [];
  // each group with its children (docs/19-CATEGORIES.md); a parent no longer listed counts as top level
  const parentOf = (id: string) => {
    const parent = category.get(id)?.parentAppId;
    return parent && category.has(parent) ? parent : null;
  };
  const top = groupSpending(spending, parentOf).filter((s) => s.spent > 0 || s.budget !== null);

  // the rest of the household at a glance (owner 2026-12-17): debts, to-dos, vehicles, dates, assets
  const monthKey = toIsoDay(today).slice(0, 7);
  const assetName = new Map(assets.map((a) => [a.appId, a.name]));
  const urgent = standings(rules, logs, today, fills)
    .filter((s) => s.rule.active && assetName.has(s.rule.assetAppId) && (s.due.state === "overdue" || s.due.state === "soon"))
    .sort((a, b) => (a.due.state === b.due.state ? (a.due.days ?? 0) - (b.due.days ?? 0) : a.due.state === "overdue" ? -1 : 1))[0];
  const summary = overview({
    today: toIsoDay(today),
    debts: debts.map((d) => ({ type: d.type === "LENT" ? "LENT" : "BORROWED", ...debtProgress(d, ledger.debts[d.appId] ?? []) })),
    todos,
    fuelThisMonth: fills.filter((l) => toIsoDay(l.date).startsWith(monthKey)).reduce((sum, l) => sum + l.totalCost, 0),
    service: urgent ? { name: `${assetName.get(urgent.rule.assetAppId)} · ${urgent.rule.name}`, when: dueText(urgent, messages.maintenance), overdue: urgent.due.state === "overdue" } : null,
    dates: importantDates.filter((d) => d.active).map((d) => {
      const next = nextOccurrence(d, today);
      return { title: d.title, next: next ? toIsoDay(next) : null };
    }),
    assets: assets.map((a) => ({ status: a.status, value: a.currentValueIdr ?? a.purchasePriceIdr })),
  });

  return {
    messages,
    overview: summary,
    activity: changes ? activity(changes) : null,
    // when the page was read, for "5 minutes ago" (a component must not read the clock)
    now: Date.now(),
    locale,
    format,
    today: toIsoDay(today),
    firstName: user.name.split(" ")[0] ?? user.name,
    month: new Intl.DateTimeFormat(intlLocales[locale], { month: "long", timeZone: "UTC" }).format(today),
    income,
    expense,
    net: income - expense,
    active,
    total: active.reduce((sum, a) => sum + (a.balanceIdr ?? 0), 0),
    latest,
    syncNotice: (sync ? syncNotice(sync, new Date()) : null) as SyncNotice | null,
    // the error log is on Settings → Developer, which only Developers open
    canOpenLog: canAccess(user.role, "developer"),
    entry: { lookups, text: transactionsText(messages), payTitle: messages.recurring.payTitle, payNote: messages.recurring.payNote },
    // the change this month is against last month's end, when the history reaches it
    wealth: { now: wealthNow, points: series ? wealthTrend(series) : [], change: ends.length >= 2 ? wealthNow - ends[0]! : null },
    cashFlow: cashFlow(ledger.months, toIdrOrNull, today, FLOW_MONTHS),
    running: runningNet(ledger.days, toIdrOrNull, today),
    daysInMonth: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate(),
    dayOfMonth: today.getUTCDate(),
    // every card that owes counts, also one without a due day; the next payment needs one
    cards: { owed: cardsOwed(accounts), next: cards[0] ?? null },
    bills: {
      // bills, not payments: a bill overdue and due again this week counts once
      count: new Set(bills.map((b) => b.appId)).size,
      overdue: bills.filter((b) => b.overdue).length,
      amount: bills.reduce((sum, b) => sum + (toIdrOrNull(b.accountAppId, b.amount) ?? 0), 0),
    },
    budget: budgetTotal(spending),
    spending: {
      rows: top.map(
        (s): SpendRow => ({
          key: s.categoryAppId,
          name: category.get(s.categoryAppId)?.name ?? "?",
          icon: category.has(s.categoryAppId) ? categoryIcon(category.get(s.categoryAppId)!) : null,
          spent: s.spent,
          budget: s.budget,
          // the children, when the row is a group; a group's own rows show under its name
          parts:
            s.parts.length > 1 || s.parts[0]?.categoryAppId !== s.categoryAppId
              ? s.parts.filter((p) => p.spent > 0).map((p) => ({ key: p.categoryAppId, name: category.get(p.categoryAppId)?.name ?? "?", spent: p.spent }))
              : [],
        }),
      ),
      total: spending.reduce((sum, s) => sum + s.spent, 0),
    },
    attention: attentionItems(await joinReminders(attention(bills, cards, spending, SOON_DAYS, serviceDues(standings(rules, logs, today, fills), assets), dateDues(importantDates, user.id, today)), user.id), category, currencyOf, billById),
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
export type RecentEntry = DashboardData["latest"][number];

/** The list joined to its reminder rows. Without them (the database is away) it still shows, live. */
export async function joinReminders(items: ReturnType<typeof attention>, userId: string) {
  const sources = items.flatMap((item) => reminderSource(item) ?? []);
  const states = await reminderStates(sources, userId).catch(async (error) => {
    await recordLog("dashboard.reminders", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return new Map<string, ReminderState>();
  });
  return withReminders(items, (source) => states.get(keyOf(source)));
}

/**
 * Home's attention list as the cards show it, also on the notifications page (features/notifications):
 * names looked up, a bill with its currency and what Pay fills the entry form with.
 */
export function attentionItems(
  items: Awaited<ReturnType<typeof joinReminders>>,
  category: Map<string, { name: string }>,
  currencyOf: Map<string, Currency>,
  billById: Map<string, Pick<Recurring, "categoryAppId" | "debtAppId">>,
): AttentionItem[] {
  return items.map((item): AttentionItem => {
    if (item.kind === "budget") return { kind: "budget", key: item.key, name: category.get(item.categoryAppId)?.name ?? "?", spent: item.spent, budget: item.budget };
    if (item.kind === "date") return { kind: "date", key: item.key, name: item.name, days: item.days, reminder: item.reminder };
    if (item.kind === "service")
      return { kind: "service", key: item.key, name: item.name, days: item.days ?? 0, dated: item.due !== null, overdue: item.overdue, reminder: item.reminder };
    if (item.kind === "card")
      return { kind: "card", key: item.key, cardAppId: item.cardAppId, name: item.name, amount: item.amount, days: item.days, reminder: item.reminder };
    const { accountAppId, due, ...bill } = item;
    const row = billById.get(item.billAppId);
    return {
      ...bill,
      currency: currencyOf.get(accountAppId) ?? "IDR",
      pay: row ? { accountAppId, categoryAppId: row.categoryAppId, debtAppId: row.debtAppId ?? null, due } : undefined,
    };
  });
}
