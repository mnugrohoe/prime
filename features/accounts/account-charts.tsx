"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { axisTick, ChartTable, compactNumber, valueLabel } from "@/components/chart-parts";
import { DateRangeField, type DateRangeText } from "@/components/date-range-field";
import type { DayRange } from "@/components/date-range.rules";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { cn } from "cn";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { addDays, rangePoints, usefulRanges, type Range, type Series } from "./account-history.rules";

// The accounts charts (owner request 2026-12-06, DESIGN.md §9): one teal line over time with a flat
// fill, and money in (teal) against money out (amber) by month. Each has a hover tooltip, value labels
// where there are two series, and a table view. Loaded on the client after the page (account-charts-lazy).
// Owner 2026-12-08 (audit 011): the table waits behind a ⋮ (Show details) at the end of the chart's
// controls; the change over the range carries an up or down arrow; an account's balance is drawn like a
// banking app's (`clean`): no grid and no scale, the line and its fill, the day and amount on touch.

export type ChartText = Messages["accounts"]["charts"];

const dayFormat = (locale: string, long: boolean) =>
  new Intl.DateTimeFormat(locale, long ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
const monthFormat = (locale: string) => new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit", timeZone: "UTC" });
const utc = (day: string) => new Date(`${day.length === 7 ? `${day}-01` : day}T00:00:00Z`);

/** A value over time with a range picker; the change over the range sits above the line. */
export function HistoryChart({
  series,
  currency,
  format,
  locale,
  label,
  text,
  dateText,
  cancelText,
  clean = false,
}: {
  series: Series;
  currency: Currency;
  format: NumberFormat;
  locale: string;
  label: string;
  text: ChartText;
  dateText: DateRangeText;
  cancelText: string;
  /** A banking app's balance line: no grid, no y axis (an account's page). */
  clean?: boolean;
}) {
  const id = useId();
  const offered = usefulRanges(series);
  const preset: Range = offered.includes("6m") ? "6m" : offered.at(-1)!;
  // a preset button, or days picked with the Custom field
  const [range, setRange] = useState<Range | DayRange>(preset);
  if (series.values.length < 2) return <p className="py-10 text-center text-sm text-muted-foreground">{text.notEnough}</p>;

  const custom = typeof range === "object" ? range : null;
  const points = rangePoints(series, range);
  const lastDay = addDays(series.start, series.values.length - 1);
  const money = (value: number) => formatMoney(value, currency, format);
  // ticks show the day for a short range, the month for a long one
  const short = custom ? points.length <= 100 : range === "1m" || range === "3m";
  const tick = short ? dayFormat(locale, false) : monthFormat(locale);
  // a long range labels months: one tick at the first point of each month, never the same month twice
  const ticks = short ? undefined : points.filter((p, i) => i > 0 && p.day.slice(0, 7) !== points[i - 1]!.day.slice(0, 7)).map((p) => p.day);
  const fullDay = dayFormat(locale, true);
  const config = { value: { label, color: "var(--chart-1)" } } satisfies ChartConfig;
  const first = points[0];
  const last = points.at(-1);
  const change = first && last ? last.value - first.value : 0;

  // drawn once, shown in the card and again above the table in its sheet
  const drawn = (
    <ChartContainer config={config} className="aspect-auto h-56 w-full lg:h-64">
      <AreaChart data={points} margin={{ left: clean ? 12 : 4, right: 12, top: 8 }}>
        {!clean && <CartesianGrid vertical={false} strokeOpacity={0.5} />}
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tick={axisTick}
          minTickGap={24}
          ticks={ticks}
          tickFormatter={(day: string) => tick.format(utc(day))}
        />
        <YAxis
          hide={clean}
          tickLine={false}
          axisLine={false}
          tick={axisTick}
          tickFormatter={(v: number) => compactNumber(v, locale, format)}
          width={52}
          domain={["auto", "auto"]}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
          content={
            <ChartTooltipContent
              hideIndicator
              labelFormatter={(_, payload) => fullDay.format(utc(String(payload?.[0]?.payload?.day ?? "")))}
              formatter={(value) => money(Number(value))}
            />
          }
        />
        {/* Flat fill (DESIGN.md §9): the line carries the reading, the fill only ties it to the axis. */}
        <Area
          dataKey="value"
          // smooth (owner, 2026-12-14); monotone never rises or dips past a day's own value
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={2}
          fill="var(--color-value)"
          fillOpacity={0.12}
          isAnimationActive={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("flex items-center gap-1.5 text-sm tabular-nums", change < 0 ? "text-expense" : change > 0 ? "text-income" : "text-muted-foreground")}>
          {first && points.length > 1 && (
            <>
              {change < 0 ? <TrendingDownIcon aria-hidden className="size-4" /> : change > 0 ? <TrendingUpIcon aria-hidden className="size-4" /> : null}
              {text.change.replace("{amount}", `${change > 0 ? "+" : ""}${money(change)}`).replace("{date}", fullDay.format(utc(first.day)))}
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
        {offered.length > 1 && (
          <ToggleGroup
            value={custom ? [] : [range as Range]}
            onValueChange={(value: string[]) => {
              const next = value[0] as Range | undefined;
              if (next) setRange(next);
            }}
            aria-label={text.rangeLabel}
            variant="outline"
          >
            {offered.map((r) => (
              // the name starts with what the button shows, so voice control finds "1M" (WCAG 2.5.3)
              <ToggleGroupItem
                key={r}
                value={r}
                aria-label={text.rangeName.replace("{short}", text.rangeShort[r]).replace("{long}", text.rangeLong[r])}
                className="h-11 min-w-11 px-2.5 text-xs md:h-8 md:min-w-9">
                {text.rangeShort[r]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
          <DateRangeField
            id={`${id}-custom`}
            value={custom}
            onChange={(picked) => setRange(picked ?? preset)}
            locale={locale}
            text={dateText}
            cancelText={cancelText}
            periods={["month", "day", "quarter", "year"]}
            minYear={Number(series.start.slice(0, 4))}
            maxYear={Number(lastDay.slice(0, 4))}
            emptyLabel={text.custom}
            align="end"
            className={cn("h-11 w-auto text-xs md:h-8", custom ? "border-primary text-foreground" : "text-foreground")}
          />
          {points.length >= 2 && (
            <ChartTable
              label={text.showTable}
              title={label}
              chart={drawn}
              columns={[text.day, label]}
              rows={[...points].reverse().map((p) => [fullDay.format(utc(p.day)), p.value])}
              format={money}
            />
          )}
        </div>
      </div>
      {points.length < 2 ? (
        <p className="flex h-56 items-center justify-center text-center text-sm text-muted-foreground lg:h-64">{text.customEmpty}</p>
      ) : (
        drawn
      )}
    </div>
  );
}

/** Width of one month in the flow chart: two 14 px bars, the 2 px gap between them, and air around. */
const MONTH_SLOT = 48;
const BAR = 14;

/**
 * Two series by month, in against out: a legend, the value on each bar and a table. The chart shows as
 * many of the latest months as its width holds (owner 2026-12-07), at least three. The bars keep a fixed
 * width side by side; the values stand upright above them, so close amounts never run into each other.
 */
export function FlowChart({
  points,
  currency,
  format,
  locale,
  text,
  labels,
}: {
  points: { month: string; in: number; out: number }[];
  currency: Currency;
  format: NumberFormat;
  locale: string;
  text: ChartText;
  /** The two series' names; by default the account's inflow and outflow (transfers included). */
  labels?: { in: string; out: string };
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const money = (value: number) => formatMoney(value, currency, format);
  const month = monthFormat(locale);
  const names = labels ?? { in: text.moneyIn, out: text.moneyOut };
  const config = {
    in: { label: names.in, color: "var(--chart-1)" },
    out: { label: names.out, color: "var(--chart-2)" },
  } satisfies ChartConfig;
  const all = points.map((p) => ({ ...p, label: month.format(utc(p.month)) }));
  // too narrow for a column of upright values per bar (a phone): every month, a short month name, a value axis
  // in place of the values, the exact amounts in the tooltip and the table (docs/23-REDESIGN.md stage 6)
  const dense = width > 0 && width / all.length < MONTH_SLOT;
  const fits = width === 0 ? 6 : Math.max(3, Math.floor(width / MONTH_SLOT));
  const shortMonth = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const data = dense ? all.map((p) => ({ ...p, label: shortMonth.format(utc(p.month)) })) : all.slice(-fits);
  if (points.every((p) => p.in === 0 && p.out === 0)) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{text.flowsEmpty}</p>;
  }
  // drawn once, shown in the card and again above the table in its sheet
  const drawn = (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      {/* no y axis: every bar carries its value, so a scale would only repeat them */}
      <BarChart data={data} barGap={dense ? 1 : 2} margin={{ top: dense ? 8 : 64, left: 4, right: 4 }}>
        <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={axisTick} interval={0} />
        {dense ? (
          <YAxis width={44} tickLine={false} axisLine={false} tick={axisTick} domain={[0, "dataMax"]} tickCount={4} tickFormatter={(v: number) => compactNumber(v, locale, format)} />
        ) : (
          <YAxis hide domain={[0, "dataMax"]} />
        )}
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={<ChartTooltipContent formatter={(value, name) => `${config[name as keyof typeof config].label} ${money(Number(value))}`} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        {(["in", "out"] as const).map((key) => (
          <Bar key={key} dataKey={key} fill={`var(--color-${key})`} radius={[4, 4, 0, 0]} barSize={dense ? undefined : BAR} isAnimationActive={false}>
            {!dense && <LabelList dataKey={key} content={(props) => <UprightValue {...(props as UprightProps)} locale={locale} format={format} />} />}
          </Bar>
        ))}
      </BarChart>
    </ChartContainer>
  );
  return (
    <div ref={frame} className="relative flex flex-col gap-3">
      {drawn}
      {/* the ⋮ sits in the room the chart keeps above its bars */}
      <ChartTable
        label={text.showTable}
        title={`${names.in} · ${names.out}`}
        chart={drawn}
        columns={[text.month, names.in, names.out]}
        rows={[...all].reverse().map((p) => [p.label, p.in, p.out])}
        format={money}
        className="absolute top-0 right-0"
      />
    </div>
  );
}

interface UprightProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  value?: number | string;
  locale: string;
  format: NumberFormat;
}

/** A bar's value read bottom to top, starting just above the bar: one column per bar, so labels never collide. */
function UprightValue({ x, y, width, value, locale, format }: UprightProps) {
  const amount = Number(value);
  if (!amount) return null;
  const cx = Number(x) + Number(width) / 2;
  const top = Number(y) - 6;
  return (
    <text x={cx} y={top} transform={`rotate(-90 ${cx} ${top})`} textAnchor="start" dominantBaseline="central" style={valueLabel}>
      {compactNumber(amount, locale, format)}
    </text>
  );
}
