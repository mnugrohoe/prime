"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { ViewText } from "@/components/view-switch";

// The Calendar view mode (DESIGN.md §9 "View modes"): a month grid from Monday, each day with its
// records as small chips (a dot on a phone), previous and next month above it. On a phone the month's
// records are also listed under the grid by day, since the cells are too small to read. With `onDay` a day
// can be picked (the Calendar page, R4.2): its number is a button, the picked day is ringed, and the page
// shows the day's list itself, so the list under the grid is left out.

export interface CalendarEvent {
  key: string;
  /** `yyyy-MM-dd`. */
  day: string;
  label: string;
  /** A short amount or note at the end of the chip and the row. */
  detail?: string;
  tone?: "default" | "muted" | "danger" | "done";
  onSelect?: () => void;
}

const toneClass: Record<NonNullable<CalendarEvent["tone"]>, string> = {
  // still to come: the brand edge; done: quiet, so what is left stands out
  default: "border-l-2 border-primary bg-primary/10 text-foreground",
  muted: "bg-muted text-muted-foreground line-through",
  danger: "border-l-2 border-destructive bg-destructive/10 text-destructive",
  done: "bg-muted text-muted-foreground",
};
const dotClass: Record<NonNullable<CalendarEvent["tone"]>, string> = {
  default: "bg-primary",
  muted: "bg-muted-foreground",
  danger: "bg-destructive",
  done: "bg-muted-foreground/50",
};

/** The month before or after `yyyy-MM`. */
export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const n = year * 12 + (m - 1) + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
}

export function MonthCalendar({
  month,
  onMonth,
  today,
  events,
  locale,
  text,
  selected,
  onDay,
}: {
  /** `yyyy-MM`. */
  month: string;
  onMonth: (next: string) => void;
  /** `yyyy-MM-dd`. */
  today: string;
  events: CalendarEvent[];
  /** Intl locale. */
  locale: string;
  text: ViewText;
  /** The picked day, `yyyy-MM-dd`. */
  selected?: string;
  onDay?: (day: string) => void;
}) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  // always six weeks, so changing month never moves the page under the arrows
  while (cells.length < 42) cells.push(null);
  const byDay = new Map<string, CalendarEvent[]>();
  for (const event of events) byDay.set(event.day, [...(byDay.get(event.day) ?? []), event]);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const dayName = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const listed = [...byDay.keys()].sort();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => onMonth(shiftMonth(month, -1))} aria-label={text.prevMonth}>
          <ChevronLeftIcon />
        </Button>
        <h2 className="min-w-40 text-center font-heading text-base font-semibold" aria-live="polite">
          {title}
        </h2>
        <Button variant="outline" size="icon" onClick={() => onMonth(shiftMonth(month, 1))} aria-label={text.nextMonth}>
          <ChevronRightIcon />
        </Button>
        {month !== today.slice(0, 7) && (
          <Button variant="ghost" onClick={() => onMonth(today.slice(0, 7))}>
            {text.thisMonth}
          </Button>
        )}
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border">
        <div aria-hidden className="contents">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="border-b bg-muted/50 px-2 py-1.5 text-center text-xs text-muted-foreground">
              {weekday.format(new Date(Date.UTC(2024, 0, i + 1)))}
            </div>
          ))}
        </div>
        {cells.map((day, i) => {
          const list = day ? (byDay.get(day) ?? []) : [];
          return (
            <div
              key={day ?? `blank-${i}`}
              className={cn(
                "flex min-h-14 flex-col gap-1 border-b border-l p-1 md:min-h-24 [&:nth-child(7n+1)]:border-l-0",
                !day && "bg-muted/30",
                day && day === selected && "bg-accent ring-2 ring-ring ring-inset",
              )}
              onClick={day && onDay ? () => onDay(day) : undefined}
            >
              {/* a screen reader hears the day before its records */}
              {day && list.length > 0 && !onDay && <span className="sr-only">{dayName.format(new Date(`${day}T00:00:00Z`))}</span>}
              {day && onDay && (
                <button
                  type="button"
                  aria-pressed={day === selected}
                  aria-label={dayName.format(new Date(`${day}T00:00:00Z`))}
                  className={cn(
                    "flex size-7 items-center justify-center self-end rounded-full text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    day === today ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  {Number(day.slice(8))}
                </button>
              )}
              {day && !onDay && (
                <span
                  aria-hidden
                  className={cn(
                    "flex size-6 items-center justify-center self-end rounded-full text-xs tabular-nums",
                    day === today ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
              )}
              {/* a phone shows a dot per record; the list under the grid names them */}
              <span className="flex flex-wrap gap-1 md:hidden" aria-hidden>
                {list.map((e) => (
                  <span key={e.key} className={cn("size-1.5 rounded-full", dotClass[e.tone ?? "default"])} />
                ))}
              </span>
              <span className="hidden flex-col gap-1 md:flex">
                {list.map((e) => (
                  <button
                    key={e.key}
                    type="button"
                    onClick={e.onSelect}
                    className={cn(
                      "truncate rounded px-1.5 py-0.5 text-left text-xs outline-none hover:ring-1 hover:ring-ring focus-visible:ring-2 focus-visible:ring-ring",
                      toneClass[e.tone ?? "default"],
                    )}
                    title={e.detail ? `${e.label} · ${e.detail}` : e.label}
                  >
                    {e.label}
                  </button>
                ))}
              </span>
            </div>
          );
        })}
      </div>
      <ul className={cn("flex flex-col divide-y rounded-xl border md:hidden", onDay && "hidden")}>
        {listed.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">{text.emptyDay}</li>}
        {listed.flatMap((day) =>
          byDay.get(day)!.map((e) => (
            <li key={e.key}>
              <button
                type="button"
                onClick={e.onSelect}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={cn("size-2 shrink-0 rounded-full", dotClass[e.tone ?? "default"])} aria-hidden />
                  <span className="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">{dayName.format(new Date(`${day}T00:00:00Z`))}</span>
                  <span className="truncate">{e.label}</span>
                </span>
                {e.detail && <span className="shrink-0 text-muted-foreground tabular-nums">{e.detail}</span>}
              </button>
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
