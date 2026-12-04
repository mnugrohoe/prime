"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney } from "@/lib/money";

// Chart and dashboard specimens (dataviz method): the form fits the job, color is assigned by job
// (chart-1 teal and chart-2 amber are the one series pair that stays apart for color-blind readers,
// DESIGN.md §9), thin marks with 4 px rounded data ends, a recessive grid, a hover tooltip, a legend
// and value labels for two series, and a table view for every chart. All values are sample data.

type T = Messages["designSystem"];

/** `12,5 jt` style axis labels: short, in the mono face. */
function shortIdr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `${(value / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return String(value);
}

const idr = (value: number) => formatMoney(value, "IDR", "id");

const axisTick = { fontFamily: "var(--font-mono)", fontSize: 11, fill: "var(--muted-foreground)" } as const;
/** Value labels on bars: text ink, never the series color. */
const valueLabel = { ...axisTick, fill: "var(--foreground)" } as const;

function SampleTag({ text }: { text: string }) {
  return (
    <Badge variant="outline" className="self-start">
      {text}
    </Badge>
  );
}

/** The data behind a chart, for screen readers and anyone who wants the numbers. */
function TableView({ label, columns, rows }: { label: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{label}</summary>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c}>{c}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={String(row[0])}>
              {row.map((cell, i) => (
                <TableCell key={i} className={i > 0 ? "tabular-nums" : ""}>
                  {typeof cell === "number" ? idr(cell) : cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  );
}

// ---------------------------------------------------------------- KPI tiles

const kpis = [
  { key: "income", value: 12_500_000, change: 4.2, tone: "income" },
  { key: "expense", value: -7_320_000, change: -6.1, tone: "expense" },
  { key: "net", value: 5_180_000, change: 21.0, tone: "plain" },
] as const;

export function KpiTiles({ t }: { t: T }) {
  const d = t.demo;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map((kpi) => {
          const up = kpi.change >= 0;
          const Arrow = up ? ArrowUpRightIcon : ArrowDownRightIcon;
          return (
            <div key={kpi.key} className="flex flex-col gap-1 rounded-xl border p-4">
              <span className="text-sm text-muted-foreground">{d.kpiLabel.replace("{label}", d[kpi.key])}</span>
              <Money
                amount={kpi.value}
                currency="IDR"
                format="id"
                tone={kpi.tone}
                signed={kpi.tone !== "plain"}
                className="font-heading text-[28px] font-semibold"
              />
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Arrow className="size-3.5" aria-hidden />
                {(up ? d.up : d.down).replace("{value}", Math.abs(kpi.change).toLocaleString("id-ID"))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- income and expense by month

/** `m` is the month index, 0 = January. */
const months = [
  { m: 5, income: 11_800_000, expense: 8_100_000 },
  { m: 6, income: 12_500_000, expense: 9_450_000 },
  { m: 7, income: 12_500_000, expense: 7_900_000 },
  { m: 8, income: 13_100_000, expense: 10_200_000 },
  { m: 9, income: 12_000_000, expense: 7_800_000 },
  { m: 10, income: 12_500_000, expense: 7_320_000 },
];

const flowSeries = ["income", "expense"] as const;

export function IncomeExpenseChart({ t }: { t: T }) {
  const d = t.demo;
  const config = {
    income: { label: d.income, color: "var(--chart-1)" },
    expense: { label: d.expense, color: "var(--chart-2)" },
  } satisfies ChartConfig;
  const data = months.map((row) => ({ ...row, month: d.months[row.m] }));
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <BarChart data={data} barGap={2} margin={{ top: 20, left: 4, right: 4 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={shortIdr} width={48} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltipContent formatter={(value, name) => `${config[name as keyof typeof config].label} ${idr(Number(value))}`} />}
          />
          <ChartLegend content={<ChartLegendContent />} />
          {flowSeries.map((key) => (
            <Bar key={key} dataKey={key} fill={`var(--color-${key})`} radius={[4, 4, 0, 0]} maxBarSize={28}>
              <LabelList dataKey={key} position="top" formatter={(v: unknown) => shortIdr(Number(v))} style={valueLabel} />
            </Bar>
          ))}
        </BarChart>
      </ChartContainer>
      <TableView
        label={t.showTable}
        columns={[d.month, d.income, d.expense]}
        rows={data.map((row) => [row.month, row.income, row.expense])}
      />
    </div>
  );
}

// ---------------------------------------------------------------- balance over time

/** December last year to November. */
const balance = [
  41_200_000, 43_900_000, 42_100_000, 45_600_000, 47_300_000, 46_800_000, 50_500_000, 53_550_000, 58_150_000,
  61_050_000, 65_250_000, 70_430_000,
];

export function AreaChartSpecimen({ t }: { t: T }) {
  const d = t.demo;
  const config = { value: { label: d.balance, color: "var(--chart-1)" } } satisfies ChartConfig;
  const data = balance.map((value, i) => ({ month: d.months[(i + 11) % 12], value }));
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={config} className="aspect-auto h-56 w-full">
        <AreaChart data={data} margin={{ left: 4, right: 12 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={shortIdr} width={48} domain={["dataMin - 5000000", "auto"]} />
          <ChartTooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={<ChartTooltipContent hideIndicator formatter={(value) => idr(Number(value))} />}
          />
          {/* Flat fill (DESIGN.md §9): the line carries the reading, the fill only ties it to the axis. */}
          <Area
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="var(--color-value)"
            fillOpacity={0.12}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
          />
        </AreaChart>
      </ChartContainer>
      <TableView label={t.showTable} columns={[d.month, d.balance]} rows={data.map((b) => [b.month, b.value])} />
    </div>
  );
}

// ---------------------------------------------------------------- spending by category

const categories = [
  { key: "groceries", value: 2_480_000 },
  { key: "foodBeverage", value: 1_350_000 },
  { key: "transportation", value: 980_000 },
  { key: "electricity", value: 720_000 },
  { key: "mobileInternet", value: 450_000 },
  { key: "other", value: 1_340_000 },
] as const;

export function CategoryChartSpecimen({ t }: { t: T }) {
  const d = t.demo;
  const config = { value: { label: d.spent, color: "var(--chart-1)" } } satisfies ChartConfig;
  const data = categories.map((c) => ({ name: d.categories[c.key], value: c.value }));
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 64 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            tickLine={false}
            axisLine={false}
            width={120}
            tick={{ ...axisTick, fontFamily: "var(--font-sans)", fontSize: 12, fill: "var(--foreground)" }}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltipContent hideIndicator formatter={(value) => idr(Number(value))} />}
          />
          <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="value" position="right" formatter={(v: unknown) => shortIdr(Number(v))} style={valueLabel} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <TableView label={t.showTable} columns={[d.category, d.spent]} rows={data.map((c) => [c.name, c.value])} />
    </div>
  );
}

// ---------------------------------------------------------------- budget meter

const budgets = [
  { key: "groceries", used: 2_480_000, budget: 3_000_000 },
  { key: "foodBeverage", used: 1_350_000, budget: 1_200_000 },
  { key: "transportation", used: 980_000, budget: 1_500_000 },
] as const;

export function BudgetMeter({ t }: { t: T }) {
  const d = t.demo;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ul className="flex flex-col gap-4">
        {budgets.map((b) => {
          const share = b.used / b.budget;
          const over = share > 1;
          const percent = Math.round(share * 100);
          const name = d.categories[b.key];
          const usedOf = d.usedOf.replace("{used}", idr(b.used)).replace("{budget}", idr(b.budget));
          return (
            <li key={b.key} className="flex flex-col gap-1.5">
              <span className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{name}</span>
                <span className={`text-xs tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`}>
                  {usedOf} · {over ? d.overBy.replace("{amount}", idr(b.used - b.budget)) : `${percent}%`}
                </span>
              </span>
              <div
                role="meter"
                aria-label={name}
                aria-valuemin={0}
                aria-valuemax={b.budget}
                aria-valuenow={b.used}
                aria-valuetext={d.meterText.replace("{used}", idr(b.used)).replace("{budget}", idr(b.budget)).replace("{percent}", String(percent))}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div className={`h-full rounded-full ${over ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(share, 1) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
