import { monthRange, toIsoDay, todayIn } from "@/lib/dates";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { listAccountsWithBalances } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { allTransactionRows, newestOf } from "@/features/transactions";
import { findUserSettings } from "@/features/users";

// Home's data (R1.9), read once for both the phone and the desktop layout (DESIGN.md §5): this
// month's income and expense, the active accounts and the latest entries, all from cached rows.

const RECENT = 6;

export async function loadDashboard() {
  // the session first: it makes the render request-time before any Sheets read (Cache Components)
  const user = await requireSession();
  const [messages, locale, settings] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id)]);
  const [accounts, categories, rows, rates] = await Promise.all([
    listAccountsWithBalances(),
    listCategories(),
    allTransactionRows(),
    getRates(),
  ]);
  // the latest entries come from the rows already read, not from a second Sheets read
  const recent = newestOf(rows, RECENT * 3);
  const format = (settings?.numberFormat ?? "id") as NumberFormat;
  const today = todayIn(user.timezone);

  // this month's income and expense in IDR; transfers and office rows are not spending (Q59)
  const category = new Map(categories.map((c) => [c.appId, c]));
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const { start, end } = monthRange(today);
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.date < start || row.date >= end) continue;
    const type = category.get(row.category_app_id)?.type;
    if (type !== "INCOME" && type !== "EXPENSE") continue;
    const currency = currencyOf.get(row.account_app_id) ?? "IDR";
    const idr = row.amount * (currency === "IDR" ? 1 : (rates[currency] ?? 0));
    if (type === "INCOME") income += idr;
    else expense += idr;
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
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
export type RecentEntry = DashboardData["latest"][number];
