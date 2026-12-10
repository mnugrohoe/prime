import "server-only";
import { toIsoDay, todayIn } from "@/lib/dates";
import { intlLocales } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/dictionaries";
import type { CurrentUser } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import { listCategories, readLearnedKeywords } from "@/features/categories";
import { listDebts } from "@/features/debts";
import { getRates } from "@/features/exchange-rates";
import { listRecurring } from "@/features/recurring";
import { findUserSettings } from "@/features/users";
import { getLedger } from "./transaction.queries";
import type { Lookups } from "./transaction.view";

/** What the list and form look up, loaded once per screen. */
export async function loadLookups(user: CurrentUser): Promise<Lookups> {
  const [categories, accounts, analytics, ledger, rates, settings, locale, learned, bills, debts] = await Promise.all([
    listCategories(),
    listAccounts(),
    listAnalyticsAccounts(),
    getLedger(),
    getRates(),
    findUserSettings(user.id),
    getLocale(),
    readLearnedKeywords(),
    listRecurring(),
    listDebts(),
  ]);
  return {
    categories,
    accounts,
    analytics: analytics.map((a) => ({ appId: a.appId, name: a.name, active: a.active })),
    bills: bills.map((b) => ({ appId: b.appId, name: b.name, active: b.active })),
    // the sheet works out `active`; unknown counts as still open
    debts: debts.map((d) => ({ appId: d.appId, name: d.name, active: d.active !== false })),
    useCount: ledger.categoryUse,
    accountUse: Object.fromEntries(Object.entries(ledger.accounts).map(([id, a]) => [id, a.rowCount])),
    learned,
    rates,
    // a login without a person (an Admin) starts on Shared; Bersama is otherwise picked by hand (Q76)
    defaultPerson: user.person ?? "Bersama",
    today: toIsoDay(todayIn(user.timezone)),
    format: settings?.numberFormat ?? "id",
    debug: user.debugMode,
    locale: intlLocales[locale],
  };
}
