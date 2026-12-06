"use client";

import { useId, useState } from "react";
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
import { addDays, rangePoints, usefulRanges, type Range, type Series } from "./account-history.rules";

// The accounts charts (owner request 2026-12-06, DESIGN.md §9): one teal line over time with a flat
// fill, and money in (teal) against money out (amber) by month. Each has a hover tooltip, value labels
// where there are two series, and a table view. Loaded on the client after the page (account-charts-lazy).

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
}: {
  series: Series;
  currency: Currency;
  format: NumberFormat;
  locale: string;
  label: string;
  text: ChartText;
  dateText: DateRangeText;
  cancelText: string;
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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          {first && points.length > 1
            ? text.change.replace("{amount}", `${change > 0 ? "+" : ""}${money(change)}`).replace("{date}", fullDay.format(utc(first.day)))
            : null}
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
        </div>
      </div>
      {points.length < 2 ? (
        <p className="flex h-56 items-center justify-center text-center text-sm text-muted-foreground lg:h-64">{text.customEmpty}</p>
      ) : (
        <>
      <ChartContainer config={config} className="aspect-auto h-56 w-full lg:h-64">
        <AreaChart data={points} margin={{ left: 4, right: 12, top: 4 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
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
            tickLine={false}
            axisLine={false}
            tick={axisTick}
            tickFormatter={(v: number) => compactNumber(v, locale)}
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
            // straight between points: a smoothed curve would show values no day had
            type="linear"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="var(--color-value)"
            fillOpacity={0.12}
            isAnimationActive={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
          />
        </AreaChart>
      </ChartContainer>
      <ChartTable
        label={text.showTable}
        columns={[text.day, label]}
        rows={[...points].reverse().map((p) => [fullDay.format(utc(p.day)), p.value])}
        format={money}
      />
        </>
      )}
    </div>
  );
}

/** Money in against money out by month: two series, so a legend and labels on the bars. */
export function FlowChart({
  points,
  currency,
  format,
  locale,
  text,
}: {
  points: { month: string; in: number; out: number }[];
  currency: Currency;
  format: NumberFormat;
  locale: string;
  text: ChartText;
}) {
  const money = (value: number) => formatMoney(value, currency, format);
  const month = monthFormat(locale);
  const config = {
    in: { label: text.moneyIn, color: "var(--chart-1)" },
    out: { label: text.moneyOut, color: "var(--chart-2)" },
  } satisfies ChartConfig;
  const data = points.map((p) => ({ ...p, label: month.format(utc(p.month)) }));
  if (points.every((p) => p.in === 0 && p.out === 0)) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{text.flowsEmpty}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <ChartContainer config={config} className="aspect-auto h-60 w-full">
        <BarChart data={data} barGap={2} margin={{ top: 20, left: 4, right: 4 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => compactNumber(v, locale)} width={52} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltipContent formatter={(value, name) => `${config[name as keyof typeof config].label} ${money(Number(value))}`} />}
          />
          <ChartLegend content={<ChartLegendContent />} />
          {(["in", "out"] as const).map((key) => (
            <Bar key={key} dataKey={key} fill={`var(--color-${key})`} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
              <LabelList
                dataKey={key}
                position="top"
                formatter={(v: unknown) => (Number(v) === 0 ? "" : compactNumber(Number(v), locale))}
                style={valueLabel}
              />
            </Bar>
          ))}
        </BarChart>
      </ChartContainer>
      <ChartTable
        label={text.showTable}
        columns={[text.month, text.moneyIn, text.moneyOut]}
        rows={[...data].reverse().map((p) => [p.label, p.in, p.out])}
        format={money}
      />
    </div>
  );
}
