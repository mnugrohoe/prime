import Link from "next/link";
import { CalendarDaysIcon, CarIcon, ChevronRightIcon, ClipboardListIcon, HandCoinsIcon, HistoryIcon, PackageIcon } from "lucide-react";
import { SenText } from "@/components/money";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { DashboardData } from "./dashboard.data";
import { activityPages } from "./dashboard.overview";
import { SectionHeader } from "./dashboard-parts";
import { Tile } from "./dashboard-tile";

// Home's view of the whole household (owner 2026-12-17): one line per part of Prime outside the money
// cards, each opening its page, and the latest changes anyone made.

const fill = (text: string, values: Record<string, string | number>) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, String(v)), text);

function Line({ href, icon, label, detail, problem }: { href: string; icon: React.ReactNode; label: string; detail: React.ReactNode; problem?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center gap-3 px-4 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg:first-child]:size-5 [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-muted-foreground">
        {icon}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">{label}</span>
          <span className={cn("truncate text-xs tabular-nums", problem ? "text-destructive" : "text-muted-foreground")}>{detail}</span>
        </span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

export function OverviewTile({ data, className }: { data: DashboardData; className?: string }) {
  const t = data.messages.dashboard.overview;
  const o = data.overview;
  const idr = (amount: number) => formatMoney(amount, "IDR", data.format);
  const at = (path: string) => localizePath(data.locale, path);
  const when = new Intl.RelativeTimeFormat(intlLocales[data.locale], { numeric: "auto" });
  return (
    <Tile labelledBy="dash-overview" header={<SectionHeader id="dash-overview" title={t.title} />} className={className} bodyClassName="p-0">
      <ul className="flex flex-col divide-y">
        <Line href={at("/debts")} icon={<HandCoinsIcon />} label={t.debts} detail={o.debts.open ? <SenText format={data.format}>{fill(t.debtsLine, { owe: idr(o.debts.owe), owed: idr(o.debts.owed) })}</SenText> : t.debtsNone} />
        <Line href={at("/todo")} icon={<ClipboardListIcon />} label={t.todos} problem={o.todos.overdue > 0} detail={o.todos.open ? fill(t.todosLine, { open: o.todos.open, overdue: o.todos.overdue }) : t.todosNone} />
        <Line
          href={at(o.vehicles.service ? "/tasks" : "/fuel")}
          icon={<CarIcon />}
          label={t.vehicles}
          problem={o.vehicles.service?.overdue}
          detail={[o.vehicles.service ? `${o.vehicles.service.name} · ${o.vehicles.service.when}` : t.serviceNone, fill(t.fuelLine, { amount: idr(o.vehicles.fuel) })].join(" · ")}
        />
        <Line href={at("/important-dates")} icon={<CalendarDaysIcon />} label={t.dates} detail={o.nextDate ? fill(t.dateLine, { name: o.nextDate.title, when: when.format(o.nextDate.days, "day") }) : t.datesNone} />
        <Line href={at("/assets")} icon={<PackageIcon />} label={t.assets} detail={<SenText format={data.format}>{fill(t.assetsLine, { count: o.assets.count, amount: idr(o.assets.value) })}</SenText>} />
      </ul>
    </Tile>
  );
}

/** Who changed what, newest first; hidden while the history cannot be read. */
export function ActivityTile({ data, className, scroll }: { data: DashboardData; className?: string; scroll?: boolean }) {
  if (!data.activity) return null;
  const t = data.messages.dashboard.activity;
  const when = new Intl.RelativeTimeFormat(intlLocales[data.locale], { numeric: "auto" });
  const ago = (iso: string) => {
    const minutes = Math.round((new Date(iso).getTime() - data.now) / 60_000);
    if (Math.abs(minutes) < 60) return when.format(minutes, "minute");
    if (Math.abs(minutes) < 60 * 24) return when.format(Math.round(minutes / 60), "hour");
    return when.format(Math.round(minutes / 1440), "day");
  };
  return (
    <Tile labelledBy="dash-activity" header={<SectionHeader id="dash-activity" title={t.title} />} className={className} bodyClassName="p-0" scroll={scroll}>
      {data.activity.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {data.activity.map((line) => (
            <li key={line.id}>
              <Link href={localizePath(data.locale, activityPages[line.table] ?? "/dashboard")} className="flex min-h-12 items-start gap-3 px-4 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                <HistoryIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">
                    <span className="font-medium">{line.who ?? t.someone}</span> {t.ops[line.op as "create" | "update" | "delete"]} {t.tables[line.table as keyof typeof t.tables]}
                    {line.name && <span className="text-muted-foreground"> · {line.name}</span>}
                  </span>
                  <span className="text-xs text-muted-foreground">{ago(line.at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}
