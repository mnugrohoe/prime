import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheckIcon } from "lucide-react";
import { TitleWithTip } from "@/components/info-tip";
import { EmptyState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { listFuelLogs } from "@/features/fuel";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { todayIn } from "@/lib/dates";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { SectionTabs } from "./section-tabs";
import { dueText } from "./maintenance.due-text";
import { bySoonest, standings, type RuleStanding } from "./maintenance.overview";
import { listMaintenanceLogs, listMaintenanceRules } from "./maintenance.queries";

// Tasks (R3.4, 10: 3.4 #10; docs/02-DESIGN.md §3.13): only what is overdue, due soon or watched.
// Maintenance holds every rule and log.

export async function generateMetadata(): Promise<Metadata> {
  const { maintenance } = await getMessages();
  return { title: maintenance.tasks.title };
}

export async function TasksScreen() {
  const user = await requireSession();
  const [messages, locale, rules, logs, assets, fills] = await Promise.all([getMessages(), getLocale(), listMaintenanceRules(), listMaintenanceLogs(), listAssets(), listFuelLogs()]);
  const t = messages.maintenance;
  const names = new Map(assets.filter((a) => a.status === "ACTIVE").map((a) => [a.appId, a.name]));
  const watched = standings(rules, logs, todayIn(user.timezone), fills).filter((s) => s.rule.active && names.has(s.rule.assetAppId)).sort(bySoonest);
  const groups: { key: "overdue" | "soon" | "watching"; rows: RuleStanding[] }[] = [
    { key: "overdue", rows: watched.filter((s) => s.due.state === "overdue") },
    { key: "soon", rows: watched.filter((s) => s.due.state === "soon") },
    { key: "watching", rows: watched.filter((s) => s.due.state === "later" || s.due.state === "unknown") },
  ];
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header>
        <TitleWithTip title={t.tasks.title} tip={t.tasks.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.tasks.title)} className="font-heading text-xl font-semibold" />
      </header>
      <SectionTabs locale={locale} current="due" labels={{ due: t.tasks.title, all: t.title, nav: t.title }} />
      {watched.length === 0 && <EmptyState icon={<CircleCheckIcon />} caption={t.tasks.empty} />}
      {groups
        .filter((g) => g.rows.length > 0)
        .map((group) => (
          <section key={group.key} aria-labelledby={`tasks-${group.key}`} className="flex flex-col gap-2">
            <h2 id={`tasks-${group.key}`} className="text-sm font-medium text-muted-foreground">
              {t.tasks.groups[group.key]}
            </h2>
            <ul className="flex flex-col divide-y rounded-xl border">
              {group.rows.map((s) => (
                <li key={s.rule.appId} className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-sm">{`${names.get(s.rule.assetAppId)} · ${s.rule.name}`}</span>
                    <span className={`text-xs tabular-nums ${group.key === "overdue" ? "text-destructive" : "text-muted-foreground"}`}>{dueText(s, t, intlLocales[locale])}</span>
                  </span>
                  <Link href={`${localizePath(locale, "/maintenance")}?asset=${s.rule.assetAppId}&rule=${s.rule.appId}`} className={buttonVariants({ variant: "outline", className: "min-h-12 md:min-h-8" })}>
                    {t.addLog}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
