import { SectionTabs } from "./section-tabs";
import type { Metadata } from "next";
import { TitleWithTip } from "@/components/info-tip";
import { listFuelLogs } from "@/features/fuel";
import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { listVendors } from "@/features/vendors";
import { todayIn } from "@/lib/dates";
import { intlLocales } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { MaintenancePanel } from "./maintenance-panel";
import { standings } from "./maintenance.overview";
import { listMaintenanceLogs, listMaintenanceRules } from "./maintenance.queries";

// Maintenance (R3.2, R3.3; docs/02-DESIGN.md §3.13): every rule and every service logged.
// `?log=` opens one log (the transaction list's way in, Q63); `?asset=&rule=` starts a new one.

export async function generateMetadata(): Promise<Metadata> {
  const { maintenance } = await getMessages();
  return { title: maintenance.title };
}

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function MaintenanceScreen({ searchParams }: { searchParams: Search }) {
  const user = await requireSession();
  const [search, messages, locale, rules, logs, assets, vendors, accounts, own, fills] = await Promise.all([
    searchParams,
    getMessages(),
    getLocale(),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listVendors(),
    listAccounts(),
    findUserSettings(user.id),
    listFuelLogs(),
  ]);
  const one = (key: string) => (typeof search[key] === "string" ? (search[key] as string) : null);
  const { title, description } = messages.maintenance;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header>
        <TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
      </header>
      <SectionTabs locale={locale} current="all" labels={{ due: messages.maintenance.tasks.title, all: title, nav: title }} />
      <MaintenancePanel
        standings={standings(rules, logs, todayIn(user.timezone), fills)}
        fills={fills.map((f) => ({ assetAppId: f.assetAppId, odometerKm: f.odometerKm }))}
        logs={logs}
        assets={assets.map((a) => ({ appId: a.appId, name: a.name, vehicle: a.type === "VEHICLE", active: a.status === "ACTIVE" }))}
        vendors={vendors.map((v) => ({ appId: v.appId, name: v.name, active: v.active }))}
        accounts={accounts.map((a) => ({ appId: a.appId, name: a.name, currency: a.currency, active: a.active }))}
        open={{ log: one("log"), asset: one("asset"), rule: one("rule") }}
        format={own?.numberFormat ?? "id"}
        locale={intlLocales[locale]}
        text={{ t: messages.maintenance, common: messages.common, errors: messages.errors }}
      />
    </div>
  );
}
