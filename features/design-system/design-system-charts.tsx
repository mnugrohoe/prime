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
// (chart-1 teal and chart-2 amber are the one series pair that stays apart for color-blind readers),
// thin marks with 4 px rounded data ends, a recessive grid, a hover tooltip, a legend for two
// series, and a table view for every chart. All values are sample data and say so.

type T = Messages["designSystem"];

/** `12,5 jt` style axis labels: short, in the mono face. */
function shortIdr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `${(value / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return String(value);
}

const axisTick = { fontFamily: "var(--font-mono)", fontSize: 11, fill: "var(--muted-foreground)" } as const;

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
                  {typeof cell === "number" ? formatMoney(cell, "IDR", "id") : cell}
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
  { label: "Income", value: 12_500_000, change: 4.2, tone: "income" as const, compare: "vs October" },
  { label: "Expense", value: -7_320_000, change: -6.1, tone: "expense" as const, compare: "vs October" },
  { label: "Net", value: 5_180_000, change: 21.0, tone: "plain" as const, compare: "vs October" },
];

export function KpiTiles({ sample }: { sample: string }) {
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={sample} />
      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map((kpi) => {
          const up = kpi.change >= 0;
          const Arrow = up ? ArrowUpRightIcon : ArrowDownRightIcon;
          return (
            <div key={kpi.label} className="flex flex-col gap-1 rounded-xl border p-4">
              <span className="text-sm text-muted-foreground">{kpi.label} · November 2026</span>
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
                {up ? "Up" : "Down"} {Math.abs(kpi.change).toLocaleString("id-ID")}% {kpi.compare}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- income and expense by month

const months = [
  { month: "Jun", income: 11_800_000, expense: 8_100_000 },
  { month: "Jul", income: 12_500_000, expense: 9_450_000 },
  { month: "Aug", income: 12_500_000, expense: 7_900_000 },
  { month: "Sep", income: 13_100_000, expense: 10_200_000 },
  { month: "Oct", income: 12_000_000, expense: 7_800_000 },
  { month: "Nov", income: 12_500_000, expense: 7_320_000 },
];

const flowConfig = {
  income: { label: "Income", color: "var(--chart-1)" },
  expense: { label: "Expense", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function IncomeExpenseChart({ t }: { t: T }) {
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={flowConfig} className="aspect-auto h-64 w-full">
        <BarChart data={months} barGap={2} margin={{ left: 4, right: 4 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={shortIdr} width={48} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltipContent formatter={(value, name) => `${flowConfig[name as keyof typeof flowConfig].label} ${formatMoney(Number(value), "IDR", "id")}`} />}
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ChartContainer>
      <TableView
        label={t.showTable}
        columns={["Month", "Income", "Expense"]}
        rows={months.map((m) => [m.month, m.income, m.expense])}
      />
    </div>
  );
}

// ---------------------------------------------------------------- balance over time

const balance = [
  { month: "Dec", value: 41_200_000 },
  { month: "Jan", value: 43_900_000 },
  { month: "Feb", value: 42_100_000 },
  { month: "Mar", value: 45_600_000 },
  { month: "Apr", value: 47_300_000 },
  { month: "May", value: 46_800_000 },
  { month: "Jun", value: 50_500_000 },
  { month: "Jul", value: 53_550_000 },
  { month: "Aug", value: 58_150_000 },
  { month: "Sep", value: 61_050_000 },
  { month: "Oct", value: 65_250_000 },
  { month: "Nov", value: 70_430_000 },
];

const balanceConfig = { value: { label: "Balance", color: "var(--chart-1)" } } satisfies ChartConfig;

export function AreaChartSpecimen({ t }: { t: T }) {
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={balanceConfig} className="aspect-auto h-56 w-full">
        <AreaChart data={balance} margin={{ left: 4, right: 12 }}>
          <defs>
            <linearGradient id="ds-balance" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={shortIdr} width={48} domain={["dataMin - 5000000", "auto"]} />
          <ChartTooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={<ChartTooltipContent hideIndicator formatter={(value) => formatMoney(Number(value), "IDR", "id")} />}
          />
          <Area
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="url(#ds-balance)"
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
          />
        </AreaChart>
      </ChartContainer>
      <TableView label={t.showTable} columns={["Month", "Balance"]} rows={balance.map((b) => [b.month, b.value])} />
    </div>
  );
}

// ---------------------------------------------------------------- spending by category

const categories = [
  { name: "Groceries", value: 2_480_000 },
  { name: "Food & Beverage", value: 1_350_000 },
  { name: "Transportation", value: 980_000 },
  { name: "Electricity", value: 720_000 },
  { name: "Mobile & Internet", value: 450_000 },
  { name: "Other", value: 1_340_000 },
];

const categoryConfig = { value: { label: "Spent", color: "var(--chart-1)" } } satisfies ChartConfig;

export function CategoryChartSpecimen({ t }: { t: T }) {
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <ChartContainer config={categoryConfig} className="aspect-auto h-64 w-full">
        <BarChart data={categories} layout="vertical" margin={{ left: 4, right: 64 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={120} tick={{ ...axisTick, fontFamily: "var(--font-sans)", fontSize: 12, fill: "var(--foreground)" }} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltipContent hideIndicator formatter={(value) => formatMoney(Number(value), "IDR", "id")} />}
          />
          <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="value" position="right" formatter={(v: unknown) => shortIdr(Number(v))} style={axisTick} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <TableView label={t.showTable} columns={["Category", "Spent"]} rows={categories.map((c) => [c.name, c.value])} />
    </div>
  );
}

// ---------------------------------------------------------------- budget meter

const budgets = [
  { name: "Groceries", used: 2_480_000, budget: 3_000_000 },
  { name: "Food & Beverage", used: 1_350_000, budget: 1_200_000 },
  { name: "Transportation", used: 980_000, budget: 1_500_000 },
];

export function BudgetMeter({ sample }: { sample: string }) {
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={sample} />
      <ul className="flex flex-col gap-4">
        {budgets.map((b) => {
          const share = b.used / b.budget;
          const over = share > 1;
          return (
            <li key={b.name} className="flex flex-col gap-1.5">
              <span className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{b.name}</span>
                <span className={`text-xs tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`}>
                  {formatMoney(b.used, "IDR", "id")} of {formatMoney(b.budget, "IDR", "id")}
                  {over ? ` · over by ${formatMoney(b.used - b.budget, "IDR", "id")}` : ` · ${Math.round(share * 100)}%`}
                </span>
              </span>
              <div
                role="meter"
                aria-label={b.name}
                aria-valuemin={0}
                aria-valuemax={b.budget}
                aria-valuenow={b.used}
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
