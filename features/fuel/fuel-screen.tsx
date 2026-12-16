import type { Metadata } from "next";
import { TitleWithTip } from "@/components/info-tip";
import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { todayIn, toIsoDay } from "@/lib/dates";
import { intlLocales } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { FuelPanel } from "./fuel-panel";
import { listFuelLogs, listFuelTypes } from "./fuel.queries";
import { economy } from "./fuel.rules";

// Fuel (R3.5): every fill-up and the fuel types. `?log=` opens one entry, the transaction list's way in
// (Q63); `?asset=` starts one for a vehicle.

export async function generateMetadata(): Promise<Metadata> {
  const { fuel } = await getMessages();
  return { title: fuel.title };
}

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function FuelScreen({ searchParams }: { searchParams: Search }) {
  const user = await requireSession();
  const [search, messages, locale, logs, types, assets, accounts, own] = await Promise.all([
    searchParams,
    getMessages(),
    getLocale(),
    listFuelLogs(),
    listFuelTypes(),
    listAssets(),
    listAccounts(),
    findUserSettings(user.id),
  ]);
  const vehicles = assets.filter((a) => a.type === "VEHICLE");
  const lastKm: Record<string, number> = {};
  const perLiter: Record<string, number> = {};
  for (const vehicle of vehicles) {
    const fills = logs.filter((l) => l.assetAppId === vehicle.appId);
    if (fills.length) lastKm[vehicle.appId] = Math.max(...fills.map((l) => l.odometerKm));
    for (const [appId, value] of economy(fills)) perLiter[appId] = value;
  }
  const { title, description } = messages.fuel;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header>
        <TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
      </header>
      <FuelPanel
        logs={logs}
        types={types}
        vehicles={vehicles.map((v) => ({ appId: v.appId, name: v.name, active: v.status === "ACTIVE" }))}
        accounts={accounts.filter((a) => a.currency === "IDR").map((a) => ({ appId: a.appId, name: a.name, active: a.active }))}
        lastKm={lastKm}
        perLiter={perLiter}
        today={toIsoDay(todayIn(user.timezone))}
        timeZone={user.timezone}
        openLog={typeof search.log === "string" ? search.log : null}
        openAsset={typeof search.asset === "string" ? search.asset : null}
        format={own?.numberFormat ?? "id"}
        locale={intlLocales[locale]}
        text={{ t: messages.fuel, common: messages.common, errors: messages.errors }}
      />
    </div>
  );
}
