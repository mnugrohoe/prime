"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "cn";
import { TitleWithTip } from "@/components/info-tip";
import { SenText } from "@/components/money";
import { MonthCalendar, type CalendarEvent } from "@/components/month-calendar";
import { Badge } from "@/components/ui/badge";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { dayNet, type CalendarItem, type CalendarState, type DayTotal } from "./calendar.rules";

// The Calendar page's month (R4.2, docs/02-DESIGN.md §3.15): the grid with a dot or chip for each bill,
// important date and service due, then the picked day's list and its money in, out and net. Today is
// picked in the running month, else the 1st.

export type CalendarText = { t: Messages["calendar"]; views: Messages["common"]["views"]; common: Messages["common"] };

/** An item as it crosses to the browser: the bill's amount already in its own currency's text. */
export type CalendarRow = Omit<CalendarItem, "amount" | "accountAppId"> & { amount: string | null };

const tone: Record<CalendarState, NonNullable<CalendarEvent["tone"]>> = { due: "default", overdue: "danger", paid: "done", skipped: "muted" };

export function CalendarView({
  month,
  today,
  items,
  totals,
  format,
  locale,
  path,
  text,
}: {
  month: string;
  today: string;
  items: CalendarRow[];
  /** Money in and out by day, in IDR, transfers left out. */
  totals: Record<string, DayTotal>;
  format: NumberFormat;
  locale: string;
  /** The page's address with the locale, for the month links. */
  path: string;
  text: CalendarText;
}) {
  const { t } = text;
  const router = useRouter();
  const [picked, setPicked] = useState(today.startsWith(month) ? today : `${month}-01`);
  const day = picked.startsWith(month) ? picked : today.startsWith(month) ? today : `${month}-01`;
  const money = (amount: number) => formatMoney(amount, "IDR", format);
  const events: CalendarEvent[] = items.map((item) => ({
    key: item.key,
    day: item.day,
    label: item.title,
    detail: item.amount ?? undefined,
    tone: tone[item.state],
    onSelect: () => setPicked(item.day),
  }));
  const list = items.filter((i) => i.day === day);
  const net = dayNet(totals[day]);
  const month_ = Object.entries(totals)
    .filter(([d]) => d.startsWith(month))
    .reduce((sum, [, v]) => ({ in: sum.in + v.in, out: sum.out + v.out }), { in: 0, out: 0 });
  const monthNet = dayNet(month_);
  const dayTitle = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

  return (
    <div className="flex flex-col gap-4">
      <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <MonthCalendar
          month={month}
          onMonth={(next) => router.push(next === today.slice(0, 7) ? path : `${path}?month=${next}`)}
          today={today}
          events={events}
          locale={locale}
          text={text.views}
          selected={day}
          onDay={setPicked}
        />
        <div className="flex flex-col gap-4">
          <section aria-labelledby="calendar-day" className="flex flex-col gap-3 rounded-xl border p-4">
            <h2 id="calendar-day" className="font-heading text-base font-semibold" aria-live="polite">
              {dayTitle}
            </h2>
            {list.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.nothing}</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {list.map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm outline-none hover:bg-accent focus-visible:bg-accent">
                      <span className="flex min-w-0 flex-col">
                        <span className={cn("truncate", item.state === "skipped" && "line-through")}>{item.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.kinds[item.kind]}
                          {item.kind === "bill" && item.state !== "overdue" ? ` · ${t.states[item.state]}` : ""}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {item.amount && (
                          <span className="tabular-nums">
                            <SenText format={format}>{item.amount}</SenText>
                          </span>
                        )}
                        {item.state === "overdue" && <Badge variant="destructive">{t.states.overdue}</Badge>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Totals label={t.dayTotal} value={net} money={money} text={t} format={format} />
          </section>
          <section aria-label={t.monthTotal} className="rounded-xl border p-4">
            <Totals label={t.monthTotal} value={monthNet} money={money} text={t} format={format} />
          </section>
        </div>
      </div>
    </div>
  );
}

function Totals({
  label,
  value,
  money,
  text,
  format,
}: {
  label: string;
  value: { in: number; out: number; net: number };
  money: (amount: number) => string;
  text: Messages["calendar"];
  format: NumberFormat;
}) {
  return (
    <dl className="flex flex-col gap-1 border-t pt-3 text-sm first:border-t-0 first:pt-0">
      <dt className="font-medium">{label}</dt>
      <dd className="grid grid-cols-3 gap-2 tabular-nums">
        <span className="flex flex-col">
          <span className="text-xs text-muted-foreground">{text.in}</span>
          <SenText format={format}>{money(value.in)}</SenText>
        </span>
        <span className="flex flex-col">
          <span className="text-xs text-muted-foreground">{text.out}</span>
          <SenText format={format}>{money(value.out)}</SenText>
        </span>
        <span className={cn("flex flex-col", value.net < 0 && "text-destructive")}>
          <span className="text-xs text-muted-foreground">{text.net}</span>
          <SenText format={format}>{money(value.net)}</SenText>
        </span>
      </dd>
    </dl>
  );
}
