import type { Metadata } from "next";
import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { requireSession } from "@/features/auth";
import { listFuelLogs } from "@/features/fuel";
import { listImportantDates } from "@/features/important-dates";
import { listMaintenanceLogs, listMaintenanceRules, standings } from "@/features/maintenance";
import { billState, dueDaysIn, listRecurring } from "@/features/recurring";
import { getLedger, summarizeTransactions } from "@/features/transactions";
import { findUserSettings } from "@/features/users";
import { toIsoDay, todayIn } from "@/lib/dates";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { daysOf, monthItems, parseCalendarMonth } from "./calendar.rules";
import { CalendarView } from "./calendar-view";

// Calendar (R4.2, 10: 3.5 #2; docs/02-DESIGN.md §3.15): one month at a time, `?month=yyyy-MM`, this month by
// default. Bills by their due days (paid, overdue or still to pay), important dates, the next service of each
// rule in use, and each day's money in and out from the transactions (transfers left out).

/** Enough periods to cover the oldest month anyone pages back to; a bill's own history stops at its start. */
const BILL_HISTORY = 400;

export async function generateMetadata(): Promise<Metadata> {
  const { calendar } = await getMessages();
  return { title: calendar.title };
}

export async function CalendarScreen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireSession();
  const query = await searchParams;
  const today = todayIn(user.timezone);
  const todayKey = toIsoDay(today);
  const month = parseCalendarMonth(typeof query.month === "string" ? query.month : undefined) ?? todayKey.slice(0, 7);
  const days = daysOf(month);
  const [messages, locale, own, bills, ledger, accounts, dates, rules, logs, assets, fills, flow] = await Promise.all([
    getMessages(),
    getLocale(),
    findUserSettings(user.id),
    listRecurring(),
    getLedger(),
    listAccounts(),
    listImportantDates(),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listFuelLogs(),
    summarizeTransactions({ from: new Date(`${days[0]}T00:00:00Z`), to: new Date(`${days.at(-1)}T00:00:00Z`) }),
  ]);
  const format = (own?.numberFormat ?? "id") as NumberFormat;
  const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));

  const billSources = bills
    .filter((bill) => bill.active)
    .map((bill) => {
      const schedule = { type: bill.type, interval: bill.interval, schedule: bill.schedule, startDate: bill.startDate, endDate: bill.endDate };
      const paid = (ledger.payments[bill.appId] ?? []).map((p) => ({ date: new Date(`${p.day}T00:00:00Z`), amount: p.amount }));
      const status = new Map(billState(schedule, paid, today, BILL_HISTORY).history.map((p) => [toIsoDay(p.due), p.status as string]));
      const due = dueDaysIn({ ...schedule, startDate: toIsoDay(bill.startDate), endDate: bill.endDate ? toIsoDay(bill.endDate) : null }, month);
      return { appId: bill.appId, name: bill.name, amount: bill.amount, accountAppId: bill.accountAppId, days: due.map((day) => ({ day, status: status.get(day) })) };
    });
  // the next service of each active rule of an asset in use, overdue or not
  const inUse = new Map(assets.filter((a) => a.status === "ACTIVE").map((a) => [a.appId, a.name]));
  const services = standings(rules, logs, today, fills).flatMap(({ rule, next, due }) => {
    const asset = inUse.get(rule.assetAppId);
    return rule.active && asset !== undefined && next.date
      ? [{ ruleAppId: rule.appId, name: `${asset}: ${rule.name}`, due: toIsoDay(next.date), overdue: due.state === "overdue" }]
      : [];
  });

  const items = monthItems({ bills: billSources, dates, services }, month).map(({ amount, accountAppId, href, ...item }) => ({
    ...item,
    href: localizePath(locale, href),
    amount: amount === null ? null : formatMoney(amount, (accountAppId && currencyOf.get(accountAppId)) || "IDR", format),
  }));
  const totals = Object.fromEntries(Object.entries(flow.days).map(([day, v]) => [day, { in: v.in, out: v.out }]));

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <CalendarView
        // a new month starts on its own picked day
        key={month}
        month={month}
        today={todayKey}
        items={items}
        totals={totals}
        format={format}
        locale={intlLocales[locale]}
        path={localizePath(locale, "/calendar")}
        text={{ t: messages.calendar, views: messages.common.views, common: messages.common }}
      />
    </div>
  );
}
