"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Badge } from "@/components/ui/badge";
import { axisTick, ChartTable, valueLabel } from "@/components/chart-parts";
import { Money } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney } from "@/lib/money";
import { AttentionList, SpendingList, StatTile } from "@/features/dashboard/dashboard-cards";

// Chart and dashboard specimens (dataviz method): the form fits the job, color is assigned by job
// (chart-1 teal for the main series and chart-2 amber for the one it is compared with; chart-3 to
// chart-5 are small accents, the 60/30/10 split of DESIGN.md §3 Charts), thin marks with 4 px rounded data ends, a recessive grid, a hover tooltip, a legend
// and value labels for two series, and a table view for every chart. All values are sample data.

type T = Messages["designSystem"];
type Dash = Messages["dashboard"];

/** `12,5 jt` style axis labels: short, in the mono face. */
function shortIdr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `${(value / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return String(value);
}

const idr = (value: number) => formatMoney(value, "IDR", "id");

function SampleTag({ text }: { text: string }) {
  return (
    <Badge variant="outline" className="self-start">
      {text}
    </Badge>
  );
}

// ---------------------------------------------------------------- stat tiles

// Home's stat tiles (features/dashboard/dashboard-cards.tsx) with sample numbers. No tile links anywhere
// here: on Home, net worth and card debt open Accounts.
export function KpiTiles({ t, dash, locale }: { t: T; dash: Dash; locale: string }) {
  const s = dash.stats;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={s.netWorth}
          value={<Money amount={184_250_000} currency="IDR" format="id" />}
          detail={s.thisMonth.replace("{amount}", `+${idr(3_420_000)}`)}
          points={[171_000_000, 174_500_000, 173_200_000, 178_900_000, 180_830_000, 184_250_000]}
        />
        <StatTile
          label={s.cardDebt}
          value={<Money amount={4_870_000} currency="IDR" format="id" />}
          detail={s.cardNext.replace("{date}", new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(Date.UTC(2026, 11, 15))).replace("{name}", "Visa")}
        />
        <StatTile label={s.bills} value={3} problem detail={s.billsOverdue.replace("{count}", "1")} />
        <StatTile
          label={s.budget}
          value={new Intl.NumberFormat(locale, { style: "percent" }).format(0.86)}
          detail={s.budgetOf.replace("{spent}", idr(4_810_000)).replace("{budget}", idr(5_700_000))}
        />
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
      <ChartTable
        format={idr}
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
      <ChartTable format={idr} label={t.showTable} columns={[d.month, d.balance]} rows={data.map((b) => [b.month, b.value])} />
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
      <ChartTable format={idr} label={t.showTable} columns={[d.category, d.spent]} rows={data.map((c) => [c.name, c.value])} />
    </div>
  );
}

// ---------------------------------------------------------------- spending against budgets

// Home's spending by category (features/dashboard/dashboard-cards.tsx): one scale for every bar, a mark
// where a budget ends, red past it.
export function BudgetMeter({ t, dash }: { t: T; dash: Dash }) {
  const c = t.demo.categories;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <SpendingList
        rows={[
          { key: "groceries", name: c.groceries, spent: 2_480_000, budget: 3_000_000 },
          { key: "foodBeverage", name: c.foodBeverage, spent: 1_350_000, budget: 1_200_000 },
          { key: "transportation", name: c.transportation, spent: 980_000, budget: 1_500_000 },
          { key: "electricity", name: c.electricity, spent: 640_000, budget: null },
        ]}
        other={410_000}
        format="id"
        text={dash.spending}
      />
    </div>
  );
}

// ---------------------------------------------------------------- needs attention

/** Home's attention list with sample items: an overdue bill and a budget gone over in red, payments coming due plain. */
export function AttentionSpecimen({ t, dash, locale }: { t: T; dash: Dash; locale: string }) {
  const c = t.demo.categories;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <AttentionList
        items={[
          { kind: "bill", key: "water", name: "PDAM", amount: 185_000, currency: "IDR", days: -3, overdue: true, missed: 2 },
          { kind: "card", key: "visa", name: "Visa", amount: 4_870_000, days: 1 },
          { kind: "bill", key: "net", name: c.mobileInternet, amount: 350_000, currency: "IDR", days: 4, overdue: false, missed: 0 },
          { kind: "budget", key: "food", name: c.foodBeverage, spent: 1_350_000, budget: 1_200_000 },
        ]}
        format="id"
        locale={locale}
        text={dash.attention}
      />
      <AttentionList items={[]} format="id" locale={locale} text={dash.attention} />
    </div>
  );
}
