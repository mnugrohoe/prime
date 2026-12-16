import "server-only";
import { listImportantDates } from "@/features/important-dates";
import { listFuelLogs } from "@/features/fuel";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { todayIn } from "@/lib/dates";
import type { NumberFormat } from "@/lib/money";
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
import { listRecurring } from "@/features/recurring";
import { dateDues } from "./dashboard.dates";
import { attention, billsDue, budgetsFor, cardDues, spendingThisMonth, type ToIdr } from "./dashboard.rules";
import { attentionItems, joinReminders } from "./dashboard.data";
import type { HomeEntryData } from "./home-entry";

// What needs attention, without the rest of Home: for the notifications page (features/notifications,
// owner 2026-12-09). The same rules and the same 7 days ahead as Home's card; every item, not the first 5.

/** Bills and card payments this many days ahead count as due soon, as on Home. */
const SOON_DAYS = 7;

export async function loadAttention() {
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [accounts, categories, ledger, rates, billRows, budgets, sync, lookups, rules, logs, assets, fills, importantDates] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    getLedger(),
    getRates(),
    listRecurring(),
    listBudgets(),
    canAccess(user.role, "admin") ? getSyncStatus().catch(() => null) : null,
    loadLookups(user),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listFuelLogs(),
    listImportantDates(),
  ]);
  const today = todayIn(user.timezone);
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const toIdrOrNull: ToIdr = (accountAppId, amount) => {
    const currency = currencyOf.get(accountAppId) ?? "IDR";
    if (currency === "IDR") return amount;
    const rate = rates[currency];
    return rate === undefined ? null : amount * rate;
  };
  const spending = spendingThisMonth(ledger.spending, budgetsFor(budgets, today), toIdrOrNull, today);
  const items = attentionItems(
    await joinReminders(attention(billsDue(billRows, ledger.payments, today, SOON_DAYS), cardDues(accounts, today), spending, SOON_DAYS, serviceDues(standings(rules, logs, today, fills), assets), dateDues(importantDates, user.id, today)), user.id),
    new Map(categories.map((c) => [c.appId, c])),
    currencyOf,
    new Map(billRows.map((b) => [b.appId, b])),
  );
  const entry: HomeEntryData = { lookups, text: transactionsText(messages), payTitle: messages.recurring.payTitle, payNote: messages.recurring.payNote };
  return {
    messages,
    locale,
    format: (settings?.numberFormat ?? "id") as NumberFormat,
    items,
    syncNotice: (sync ? syncNotice(sync, new Date()) : null) as SyncNotice | null,
    canOpenLog: canAccess(user.role, "developer"),
    entry,
  };
}
