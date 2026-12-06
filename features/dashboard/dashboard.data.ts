import { monthRange, toIsoDay, todayIn } from "@/lib/dates";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { listAccountsWithBalances } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { getLedger, listTransactions } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { getSyncStatus, syncNotice, type SyncNotice } from "@/features/sync";
import { canAccess } from "@/lib/roles";

// Home's data (R1.9), read once for both the phone and the desktop layout (DESIGN.md §5): this
// month's income and expense, the active accounts and the latest entries, all from cached rows; for
// Admins, a notice when the sync with the spreadsheets needs them (features/sync/sync.rules.ts).

const RECENT = 6;

export async function loadDashboard() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [accounts, categories, ledger, rates, recent, sync] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    getLedger(),
    getRates(),
    listTransactions({}, null, RECENT * 3),
    // a failed status read hides the notice; Settings → Spreadsheets still shows the state
    canAccess(user.role, "admin") ? getSyncStatus().catch(() => null) : null,
  ]);
  const format = (settings?.numberFormat ?? "id") as NumberFormat;
  const today = todayIn(user.timezone);

  // this month's income and expense in IDR; transfers and office rows are not spending (Q59)
  // (the ledger keeps the month totals per account in the account currency)
  const category = new Map(categories.map((c) => [c.appId, c]));
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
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
  const latest = recent.rows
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

  return {
    messages,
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
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
export type RecentEntry = DashboardData["latest"][number];
