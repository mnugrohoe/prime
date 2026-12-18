import "server-only";
import { listImportantDates } from "@/features/important-dates";
import { listFuelLogs } from "@/features/fuel";
import { recordLog } from "@/lib/app-log";
import { keyOf, reminderStates, type ReminderState } from "@/features/reminders";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { todayIn, toIsoDay } from "@/lib/dates";
import type { NumberFormat } from "@/lib/money";
import type { Currency, Person } from "@/lib/domain";
import { canAccess } from "@/lib/roles";
import { requireSession } from "@/features/auth";
import { listAccountsWithBalances } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { getLedger, loadLookups, transactionsText } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { getSyncStatus, syncNotice, type SyncNotice } from "@/features/sync";
import { listBudgets } from "@/features/budgets";
import { listAssets } from "@/features/assets";
import { listMaintenanceLogs, listMaintenanceRules, serviceDues, standings } from "@/features/maintenance";
import { listRecurring, type Recurring } from "@/features/recurring";
import { listTodos } from "@/features/todos";
import { dateDues } from "./dashboard.dates";
import { todoDues } from "./dashboard.todos";
import { attention, billsDue, budgetsFor, cardDues, reminderSource, spendingThisMonth, withReminders, type ToIdr } from "./dashboard.rules";
import type { AttentionItem } from "./dashboard-cards";
import type { HomeEntryData } from "./home-entry";

// What needs attention today, read and worked out in one place (audit A4, 2026-12-17) for Home's card and the
// notifications page (features/notifications, owner 2026-12-09): the same rules, the same 7 days ahead. Home
// shows the first 5; the notifications page shows every item. Before, the page kept its own copy of Home's
// reads and steps, so a change to one could miss the other.

/** Bills and card payments this many days ahead count as due soon. */
export const SOON_DAYS = 7;

/** The household's rows that what needs attention is worked out from. Home reads more beside them. */
export async function readAttentionSources() {
  const [accounts, categories, ledger, rates, billRows, budgets, rules, logs, assets, fills, importantDates, todos] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    getLedger(),
    getRates(),
    listRecurring(),
    listBudgets(),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listFuelLogs(),
    listImportantDates(),
    listTodos(),
  ]);
  return { accounts, categories, ledger, rates, billRows, budgets, rules, logs, assets, fills, importantDates, todos };
}

export type AttentionSources = Awaited<ReturnType<typeof readAttentionSources>>;

/** An amount in IDR, or null for a currency without a rate. */
export function idrOrNull(currencyOf: Map<string, Currency>, rates: AttentionSources["rates"]): ToIdr {
  return (accountAppId, amount) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    if (currency === "IDR") return amount;
    const rate = rates[currency];
    return rate === undefined ? null : amount * rate;
  };
}

/**
 * What needs attention for this member today, with the parts Home's tiles also show: the bills and card payments
 * due soon and this month's spending against the budgets.
 */
export async function attentionFor(sources: AttentionSources, userId: string, today: Date, person: Person | null) {
  const { accounts, categories, ledger, rates, billRows, budgets, rules, logs, assets, fills, importantDates, todos } = sources;
  const category = new Map(categories.map((c) => [c.appId, c]));
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const toIdrOrNull = idrOrNull(currencyOf, rates);
  const spending = spendingThisMonth(ledger.spending, budgetsFor(budgets, today), toIdrOrNull, today);
  const bills = billsDue(billRows, ledger.payments, today, SOON_DAYS);
  const cards = cardDues(accounts, today);
  const services = serviceDues(standings(rules, logs, today, fills), assets);
  const items = attentionItems(
    await joinReminders(attention(bills, cards, spending, SOON_DAYS, services, dateDues(importantDates, userId, today), todoDues(todos, person, toIsoDay(today), SOON_DAYS)), userId),
    category,
    currencyOf,
    new Map(billRows.map((b) => [b.appId, b])),
  );
  return { items, bills, cards, spending, category, currencyOf, toIdrOrNull };
}

/** The list joined to its reminder rows. Without them (the database is away) it still shows, live. */
async function joinReminders(items: ReturnType<typeof attention>, userId: string) {
  const sources = items.flatMap((item) => reminderSource(item) ?? []);
  const states = await reminderStates(sources, userId).catch(async (error) => {
    await recordLog("dashboard.reminders", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return new Map<string, ReminderState>();
  });
  return withReminders(items, (source) => states.get(keyOf(source)));
}

/** The attention list as the cards show it: names looked up, a bill with its currency and what Pay fills the entry form with. */
function attentionItems(
  items: Awaited<ReturnType<typeof joinReminders>>,
  category: Map<string, { name: string }>,
  currencyOf: Map<string, Currency>,
  billById: Map<string, Pick<Recurring, "categoryAppId" | "debtAppId">>,
): AttentionItem[] {
  return items.map((item): AttentionItem => {
    if (item.kind === "budget") return { kind: "budget", key: item.key, name: category.get(item.categoryAppId)?.name ?? "?", spent: item.spent, budget: item.budget };
    if (item.kind === "date") return { kind: "date", key: item.key, name: item.name, days: item.days, reminder: item.reminder };
    if (item.kind === "todo") return { kind: "todo", key: item.key, name: item.name, days: item.days, overdue: item.overdue };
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

/** What the entry form on Home and on the notifications page looks up and says. */
export function entryData(lookups: HomeEntryData["lookups"], messages: Awaited<ReturnType<typeof getMessages>>): HomeEntryData {
  return { lookups, text: transactionsText(messages), payTitle: messages.recurring.payTitle, payNote: messages.recurring.payNote };
}

/** The sync notice for an Admin; a failed status read hides it (Settings → Spreadsheets still shows the state). */
export async function readSyncNotice(role: Parameters<typeof canAccess>[0]): Promise<SyncNotice | null> {
  const sync = canAccess(role, "admin") ? await getSyncStatus().catch(() => null) : null;
  return sync ? syncNotice(sync, new Date()) : null;
}

/** The notifications page: every item that needs attention, with the entry form for Pay. */
export async function loadAttention() {
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [sources, notice, lookups] = await Promise.all([readAttentionSources(), readSyncNotice(user.role), loadLookups(user)]);
  const { items } = await attentionFor(sources, user.id, todayIn(user.timezone), user.person);
  return {
    messages,
    locale,
    format: (settings?.numberFormat ?? "id") as NumberFormat,
    items,
    syncNotice: notice,
    canOpenLog: canAccess(user.role, "developer"),
    entry: entryData(lookups, messages),
  };
}

/**
 * How many things the bell would show as unread for this member: what Home's bell counts, so the Home tab's badge
 * on every page and the bell never differ (audit 014 N5). Budgets have no reminder row, so they are not counted.
 */
export async function countUnread(): Promise<number> {
  const user = await requireSession();
  const { items } = await attentionFor(await readAttentionSources(), user.id, todayIn(user.timezone), user.person);
  return items.filter((item) => item.kind !== "budget" && item.reminder?.unread).length;
}
