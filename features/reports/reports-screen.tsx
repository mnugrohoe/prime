import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { parseMonthKey, toIsoDay, todayIn } from "@/lib/dates";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { NumberFormat } from "@/lib/money";
import { loadReport, parsePerson } from "./reports.data";
import { parseTab } from "./reports.rules";
import { ReportsView } from "./reports-view";

// Reports (R4.4, R4.5; docs/02-DESIGN.md §3.17): `?month=yyyy-MM&person=…&tab=…`, this month, everyone and
// cash flow by default.

export async function generateMetadata(): Promise<Metadata> {
  const { reports } = await getMessages();
  return { title: reports.title };
}

type Query = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/** The month, person and tab the address asks for. */
export async function readReportQuery(searchParams: Query, timezone: string) {
  const query = await searchParams;
  const today = toIsoDay(todayIn(timezone));
  return {
    today,
    month: parseMonthKey(one(query.month)) ?? today.slice(0, 7),
    person: parsePerson(one(query.person)),
    tab: parseTab(one(query.tab)),
  };
}

export async function ReportsScreen({ searchParams }: { searchParams: Query }) {
  const user = await requireSession();
  const { today, month, person, tab } = await readReportQuery(searchParams, user.timezone);
  const [messages, locale, own, report] = await Promise.all([getMessages(), getLocale(), findUserSettings(user.id), loadReport(month, person, today)]);
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <ReportsView
        key={`${month}-${person ?? "all"}`}
        report={report}
        tab={tab}
        today={today}
        format={(own?.numberFormat ?? "id") as NumberFormat}
        locale={intlLocales[locale]}
        path={localizePath(locale, "/reports")}
        text={{ t: messages.reports, people: messages.people, charts: messages.accounts.charts, common: messages.common }}
      />
    </div>
  );
}
