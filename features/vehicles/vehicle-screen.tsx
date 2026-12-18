import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FuelIcon } from "lucide-react";
import { SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { economy, listFuelLogs, listFuelTypes } from "@/features/fuel";
import { dueText, listMaintenanceLogs, listMaintenanceRules, standings } from "@/features/maintenance";
import { findUserSettings } from "@/features/users";
import { dayText, todayIn } from "@/lib/dates";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import { costInMonth, costPerKm, type Spend } from "./vehicle.rules";

// One vehicle (R3.8, docs/02-DESIGN.md §3.14): what it costs, what is next, and its fill-ups and services.

export async function generateMetadata(): Promise<Metadata> {
  const { vehicles } = await getMessages();
  return { title: vehicles.title };
}

export async function VehicleScreen({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireSession();
  const [{ id }, messages, locale, assets, fills, types, rules, services, own] = await Promise.all([
    params,
    getMessages(),
    getLocale(),
    listAssets(),
    listFuelLogs(),
    listFuelTypes(),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    findUserSettings(user.id),
  ]);
  const vehicle = assets.find((a) => a.appId === id && a.type === "VEHICLE");
  if (!vehicle) notFound();
  const t = messages.vehicles;
  const format = own?.numberFormat ?? "id";
  const today = todayIn(user.timezone);
  const myFills = fills.filter((f) => f.assetAppId === id);
  const myServices = services.filter((s) => s.assetAppId === id);
  const spends: Spend[] = [
    ...myFills.map((f) => ({ date: f.date, cost: f.totalCost, km: f.odometerKm })),
    ...myServices.map((s) => ({ date: s.date, cost: s.costIdr ?? 0, km: s.odometerKm })),
  ];
  const perKm = costPerKm(spends);
  const perLiter = economy(myFills);
  // newest first, so the first with a figure is the latest
  const latestEconomy = myFills.map((f) => perLiter.get(f.appId)).find((v) => v !== undefined);
  const rank = { overdue: 0, soon: 1, later: 2, unknown: 3 } as const;
  const next = standings(rules, services, today, fills)
    .filter((s) => s.rule.assetAppId === id && s.rule.active && s.due.state in rank)
    .sort((a, b) => rank[a.due.state as keyof typeof rank] - rank[b.due.state as keyof typeof rank] || (a.due.days ?? Infinity) - (b.due.days ?? Infinity))[0];
  const typeName = new Map(types.map((x) => [x.appId, x.name]));
  const ruleName = new Map(rules.map((r) => [r.appId, r.name]));
  const money = (value: number) => <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>;
  const timeline = [
    ...myFills.map((f) => ({ key: f.appId, date: f.date, href: `/fuel?log=${f.appId}`, kind: t.fuel, detail: `${typeName.get(f.fuelTypeAppId) ?? ""} ${f.liters} l`, cost: f.totalCost as number | null })),
    ...myServices.map((s) => ({ key: s.appId, date: s.date, href: `/maintenance?log=${s.appId}`, kind: t.service, detail: (s.ruleAppId && ruleName.get(s.ruleAppId)) || "", cost: s.costIdr })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  const stats: { label: string; value: React.ReactNode }[] = [
    { label: t.monthCost, value: money(costInMonth(spends, today)) },
    { label: t.perKm, value: perKm === null ? t.notYet : money(perKm) },
    { label: t.economy, value: latestEconomy === undefined ? t.notYet : messages.fuel.perLiter.replace("{n}", String(latestEconomy)) },
    { label: t.next, value: next ? `${next.rule.name}: ${dueText(next, messages.maintenance, intlLocales[locale])}` : t.nothing },
  ];
  const action = buttonVariants({ variant: "outline", className: "min-h-12 md:min-h-8" });
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">{vehicle.name}</h1>
        <Link href={localizePath(locale, "/assets")} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          {[vehicle.plateNumber, messages.assets.title].filter(Boolean).join(" · ")}
        </Link>
      </header>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 rounded-xl border p-3">
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-sm font-medium tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Link href={`${localizePath(locale, "/fuel")}?asset=${id}`} className={action}>
          {messages.fuel.add}
        </Link>
        <Link href={`${localizePath(locale, "/maintenance")}?asset=${id}`} className={action}>
          {messages.maintenance.addLog}
        </Link>
      </div>
      <section aria-labelledby="timeline" className="flex flex-col gap-2">
        <h2 id="timeline" className="text-sm font-medium">
          {t.timeline}
        </h2>
        {timeline.length === 0 ? (
          <EmptyState icon={<FuelIcon />} caption={t.empty} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {timeline.map((entry) => (
              <li key={entry.key}>
                <Link href={localizePath(locale, entry.href)} className="flex min-h-12 items-center gap-3 px-3 py-2 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">{[entry.kind, entry.detail.trim()].filter(Boolean).join(" · ")}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{dayText(entry.date, intlLocales[locale])}</span>
                  </span>
                  {entry.cost !== null && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{money(entry.cost)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
