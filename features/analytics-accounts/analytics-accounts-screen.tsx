import { TitleWithTip } from "@/components/info-tip";
import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { getRates } from "@/features/exchange-rates";
import { getLedger } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { intlLocales } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { toIdr } from "@/lib/money";
import { AnalyticsAccountsPanel } from "./analytics-accounts-panel";
import { listAnalyticsAccounts } from "./analytics-account.queries";
import { spentIdr } from "./analytics-account.rules";

// Analytics accounts (docs/02-DESIGN.md §3.9): its own page in the sidebar's Finance group (owner,
// 2026-12-08; it was a Settings section). Each one with what its entries spent, in IDR.

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getMessages();
  return { title: settings.analyticsAccounts.title };
}

export async function AnalyticsAccountsScreen() {
  const user = await requireSession();
  const [messages, locale, analytics, ledger, accounts, rates, own] = await Promise.all([
    getMessages(),
    getLocale(),
    listAnalyticsAccounts(),
    getLedger(),
    listAccounts(),
    getRates(),
    findUserSettings(user.id),
  ]);
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
  const spent: Record<string, number> = {};
  for (const [id, byAccount] of Object.entries(ledger.analytics)) {
    spent[id] = spentIdr(
      Object.entries(byAccount).map(([accountId, signed]) => {
        const currency = currencyOf.get(accountId) ?? "IDR";
        return toIdr(signed, currency, rates[currency] ?? 0);
      }),
    );
  }
  const { title, description } = messages.settings.analyticsAccounts;
  return (
    <div className="flex max-w-2xl flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header>
        <TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
      </header>
      <AnalyticsAccountsPanel
        accounts={analytics}
        spentIdr={spent}
        format={own?.numberFormat ?? "id"}
        locale={intlLocales[locale]}
        text={{ views: messages.common.views, t: messages.analyticsAccounts, common: messages.common, errors: messages.errors }}
      />
    </div>
  );
}
