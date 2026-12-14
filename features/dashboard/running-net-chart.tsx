"use client";

import { useState } from "react";
import { ChartTable } from "@/components/chart-parts";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { smoothPath } from "@/lib/smooth-path";

// Under Home's net (owner 2026-12-07: the panel felt empty beside the cash flow chart): the month's
// net added up day by day, as one teal line with a flat fill to zero (DESIGN.md §9). The x axis is the
// whole month, so the line stops where the entries stop. Plain SVG, no chart library: the panel is on
// the phone's first screen too. Hover or touch shows the day. No caption line over it (owner 2026-12-08,
// audit 011); every day in words waits in RunningNetDetails, the ⋮ after Home's two totals.

const utc = (day: string) => new Date(`${day}T00:00:00Z`);

export function RunningNetChart({
  points,
  days,
  today,
  todayLabel,
  format,
  locale,
}: {
  points: { day: string; value: number }[];
  /** Days in the month: the x axis runs from the 1st to the last. */
  days: number;
  /** Today's day of the month: entries after it are dated ahead, so a mark shows where today is. */
  today?: number;
  todayLabel?: string;
  format: NumberFormat;
  locale: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return null;
  const values = points.map((p) => p.value);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const span = high - low || 1;
  // percent of the box; 4 % air above and below so the 2 px line is never cut
  const x = (i: number) => (days === 1 ? 50 : (i / (days - 1)) * 100);
  const y = (v: number) => 96 - ((v - low) / span) * 92;
  const line = smoothPath(points.map((p, i) => [x(i), y(p.value)]));
  const zero = y(0);
  const area = `${line}L${x(points.length - 1).toFixed(2)},${zero}L${x(0)},${zero}Z`;
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const money = (v: number) => `${v > 0 ? "+" : ""}${formatMoney(v, "IDR", format)}`;
  const shown = hover === null ? null : points[hover]!;
  const lastDay = new Date(Date.UTC(utc(points[0]!.day).getUTCFullYear(), utc(points[0]!.day).getUTCMonth(), days));

  return (
    <figure className="flex min-h-0 flex-1 flex-col gap-1.5">
      {/* the hovered day in words; the line keeps its height, so nothing jumps */}
      <p aria-hidden className="min-h-4 text-right font-mono text-xs text-foreground tabular-nums">
        {shown ? `${short.format(utc(shown.day))} · ${money(shown.value)}` : ""}
      </p>
      <div
        className="relative min-h-24 flex-1 touch-pan-y"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - box.left) / box.width) * (days - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
        aria-hidden
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {low < 0 && (
            <line x1={0} x2={100} y1={zero} y2={zero} stroke="var(--muted-foreground)" strokeDasharray="3 3" strokeOpacity={0.6} vectorEffect="non-scaling-stroke" />
          )}
          <path d={area} fill="var(--chart-1)" fillOpacity={0.12} />
          {today !== undefined && today < points.length && (
            <line x1={x(today - 1)} x2={x(today - 1)} y1={0} y2={100} stroke="var(--muted-foreground)" strokeDasharray="2 3" strokeOpacity={0.8} vectorEffect="non-scaling-stroke" />
          )}
          <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {today !== undefined && today < points.length && todayLabel && (
          // at the top of its mark, on the side with room
          <span
            className={`absolute -top-1 font-mono text-xs text-muted-foreground ${today > days / 2 ? "-translate-x-full pr-1.5" : "pl-1.5"}`}
            style={{ left: `${x(today - 1)}%` }}
          >
            {todayLabel}
          </span>
        )}
        {shown && hover !== null && (
          <>
            <span className="absolute inset-y-0 w-px bg-muted-foreground/60" style={{ left: `${x(hover)}%` }} />
            <span
              className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-secondary bg-chart-1"
              style={{ left: `${x(hover)}%`, top: `${y(shown.value)}%` }}
            />
          </>
        )}
      </div>
      <div aria-hidden className="flex justify-between font-mono text-xs text-muted-foreground">
        <span>{short.format(utc(points[0]!.day))}</span>
        <span>{short.format(lastDay)}</span>
      </div>
    </figure>
  );
}

/** The month's net day by day, as a table, from a ⋮ menu. */
export function RunningNetDetails({
  points,
  format,
  locale,
  title,
  dayLabel,
  label,
  menuLabel,
}: {
  points: { day: string; value: number }[];
  format: NumberFormat;
  locale: string;
  /** The sheet's title and the value column. */
  title: string;
  dayLabel: string;
  /** The menu item, "Show details". */
  label: string;
  menuLabel: string;
}) {
  const long = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
  const money = (v: number) => `${v > 0 ? "+" : ""}${formatMoney(v, "IDR", format)}`;
  return (
    <ChartTable
      label={label}
      menuLabel={menuLabel}
      title={title}
      columns={[dayLabel, title]}
      rows={[...points].reverse().map((p) => [long.format(utc(p.day)), p.value])}
      format={money}
      className="-mt-2 -mr-2"
    />
  );
}
