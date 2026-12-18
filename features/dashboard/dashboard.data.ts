import { nextOccurrence } from "@/features/important-dates";
import { debtProgress, listDebts, openDebtNet } from "@/features/debts";
import { listTodos } from "@/features/todos";
import { readChanges } from "@/lib/change-log";
import { dueText, standings } from "@/features/maintenance";
import { activity, openTodos, overview } from "./dashboard.overview";
import { monthRange, toIsoDay, todayIn } from "@/lib/dates";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { categoryIcon } from "@/features/categories";
import { listLatestEntries, loadLookups } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { canAccess } from "@/lib/roles";
import { readWealthDays } from "@/features/accounts/account-history.queries";
import { idrOnAccount, liveWealth, wealthSeries } from "@/features/accounts/account-history.rules";
import { budgetTotal, cardsOwed, cashFlow, monthEnds, runningNet, groupSpending, wealthTrend } from "./dashboard.rules";
import { attentionFor, entryData, readAttentionSources, readSyncNotice } from "./dashboard.attention";
import type { SpendRow } from "./dashboard-cards";

// Home's data (R1.9), read once for both the phone and the desktop layout (DESIGN.md §5): this
// month's income and expense, the active accounts and the latest entries, all from cached rows; for
// Admins, a notice when the sync with the spreadsheets needs them (features/sync/sync.rules.ts).
// Owner 2026-12-07, more cards: net worth, card payments, bills and budgets as stat tiles, the months
// of cash flow, this month's spending by category, and what needs attention (dashboard.attention.ts, shared
// with the notifications page).

const RECENT = 6;
/** Months the cash flow chart can show; it shows as many as its width holds. */
const FLOW_MONTHS = 12;

export async function loadDashboard() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  // who changed what is for Developers only (owner 2026-12-17); for anyone else the history is not even read
  const developer = canAccess(user.role, "developer");
  const [sources, recent, notice, wealthDays, lookups, debts, todos, changes] = await Promise.all([
    // what needs attention is worked out from these, as on the notifications page (dashboard.attention.ts)
    readAttentionSources(),
    listLatestEntries(RECENT * 3),
    readSyncNotice(user.role),
    readWealthDays(),
    // the entry form opens on Home itself (owner 2026-12-09), so it has what it looks up at hand
    loadLookups(user),
    listDebts(),
    listTodos(),
    // the household's latest changes for Home's activity, Developers only; none when the history cannot be read
    developer ? readChanges(40).catch(() => null) : Promise.resolve(null),
  ]);
  const { accounts, ledger, rates, rules, logs, assets, fills, importantDates } = sources;
  const format = (settings?.numberFormat ?? "id") as NumberFormat;
  const today = todayIn(user.timezone);

  // this month's income and expense in IDR; transfers and office rows are not spending (Q59)
  // (the ledger keeps the month totals per account in the account currency)
  const { items: attentionList, bills, cards, spending, category, currencyOf, toIdrOrNull } = await attentionFor(sources, user.id, today, user.person);
  const toIdr = (accountAppId: string, amount: number) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    return amount * (currency === "IDR" ? 1 : (rates[currency] ?? 0));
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
  const wealthNow = liveWealth(ledger.flows, accounts, rates, todayIso.slice(0, 7), openDebtNet(debts, ledger.debts, idrOnAccount(accounts, rates)));
  const series = wealthDays ? wealthSeries(wealthDays, todayIso, wealthNow) : null;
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
    service: urgent ? { name: `${assetName.get(urgent.rule.assetAppId)} · ${urgent.rule.name}`, when: dueText(urgent, messages.maintenance, intlLocales[locale]), overdue: urgent.due.state === "overdue" } : null,
    dates: importantDates.filter((d) => d.active).map((d) => {
      const next = nextOccurrence(d, today);
      return { title: d.title, next: next ? toIsoDay(next) : null };
    }),
    assets: assets.map((a) => ({ status: a.status, value: a.currentValueIdr ?? a.purchasePriceIdr })),
  });

  return {
    messages,
    overview: summary,
    activity: developer && changes ? activity(changes) : null,
    // the open to-dos, in the activity's place for everyone but Developers (owner 2026-12-17)
    todos: developer ? null : openTodos(todos, toIsoDay(today)),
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
    syncNotice: notice,
    // the error log is on Settings → Developer, which only Developers open
    canOpenLog: developer,
    entry: entryData(lookups, messages),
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
    attention: attentionList,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
export type RecentEntry = DashboardData["latest"][number];
