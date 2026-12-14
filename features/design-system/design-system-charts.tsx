"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Badge } from "@/components/ui/badge";
import { axisTick, ChartTable, valueLabel } from "@/components/chart-parts";
import { Money } from "@/components/money";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney } from "@/lib/money";
import { AttentionList, BudgetMeter as BudgetBar, SpendingMap, Sparkline, StatTile } from "@/features/dashboard/dashboard-cards";
import { RunningNetChart, RunningNetDetails } from "@/features/dashboard/running-net-chart";
import { FlowChart, type ChartText } from "@/features/accounts/account-charts";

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
          chart={<Sparkline points={[171_000_000, 172_400_000, 174_500_000, 173_200_000, 175_100_000, 178_900_000, 177_600_000, 180_830_000, 182_100_000, 184_250_000]} />}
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
          chart={<BudgetBar spent={4_810_000} budget={5_700_000} day={22} days={31} label={s.budget} valueText={s.budgetOf.replace("{spent}", idr(4_810_000)).replace("{budget}", idr(5_700_000))} />}
          detail={`${s.budgetOf.replace("{spent}", idr(4_810_000)).replace("{budget}", idr(5_700_000))} · ${s.budgetPace.replace("{day}", "22").replace("{days}", "31")}`}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- income and expense by month

/** January to December: income against expenses, some months close on purpose, to show the labels stay apart. */
const flowMonths = [
  [11_800_000, 8_100_000], [12_500_000, 12_350_000], [12_500_000, 7_900_000], [13_100_000, 10_200_000],
  [12_000_000, 11_900_000], [12_500_000, 7_320_000], [12_800_000, 9_100_000], [12_500_000, 12_400_000],
  [13_400_000, 8_750_000], [12_500_000, 9_980_000], [12_900_000, 10_400_000], [18_500_000, 14_200_000],
] as const;

// The real chart (features/accounts/account-charts.tsx) with sample numbers: fixed bars side by side,
// as many months as the width holds, the values upright above the bars.
export function IncomeExpenseChart({ t, charts, locale }: { t: T; charts: ChartText; locale: string }) {
  const d = t.demo;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <FlowChart
        points={flowMonths.map(([income, expense], i) => ({ month: `2026-${String(i + 1).padStart(2, "0")}`, in: income, out: expense }))}
        currency="IDR"
        format="id"
        locale={locale}
        text={charts}
        labels={{ in: d.income, out: d.expense }}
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

/** A month's net day by day: salary early, spending after, the last week still to come. */
const running = [0, 0, 18_500_000, 17_900_000, 17_200_000, 16_850_000, 15_100_000, 14_600_000, 14_200_000, 13_050_000, 12_700_000, 12_100_000, 11_400_000, 10_950_000, 10_300_000, 9_400_000, 9_100_000, 8_200_000, 7_650_000, 7_100_000, 6_480_000, 5_900_000, 5_400_000, 4_300_000].map(
  (value, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, value }),
);

export function AreaChartSpecimen({ t, dash, charts, locale }: { t: T; dash: Dash; charts: ChartText; locale: string }) {
  const d = t.demo;
  const config = { value: { label: d.balance, color: "var(--chart-1)" } } satisfies ChartConfig;
  const data = balance.map((value, i) => ({ month: d.months[(i + 11) % 12], value }));
  return (
    <div className="flex flex-col gap-6">
      <SampleTag text={t.sample} />
      <div className="flex flex-col gap-3">
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <AreaChart data={data} margin={{ left: 4, right: 12 }}>
            <CartesianGrid vertical={false} strokeOpacity={0.5} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
            <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={shortIdr} width={48} domain={["dataMin - 5000000", "auto"]} />
            <ChartTooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={<ChartTooltipContent hideIndicator formatter={(value) => idr(Number(value))} />}
            />
            {/* Flat fill (DESIGN.md §9): the line carries the reading, the fill only ties it to the axis.
                Straight between points, as on Accounts: a smoothed curve shows values no month had. */}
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
      {/* Home's net panel chart (features/dashboard/running-net-chart.tsx), on the panel's surface */}
      <div className="flex h-64 flex-col rounded-2xl bg-secondary p-5 text-secondary-foreground">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm">{dash.running}</span>
          <RunningNetDetails points={running} format="id" locale={locale} title={dash.running} dayLabel={dash.runningDay} label={charts.showTable} menuLabel={charts.showTable} />
        </div>
        <RunningNetChart points={running} days={31} format="id" locale={locale} />
      </div>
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

// Home's spending by category (features/dashboard/spending-map.tsx): a treemap, a tile per category sized by
// its spending; the budget's bar is in the sheet a tile opens.
export function BudgetMeter({ t, dash }: { t: T; dash: Dash }) {
  const c = t.demo.categories;
  return (
    <div className="flex flex-col gap-3">
      <SampleTag text={t.sample} />
      <SpendingMap locale="en-US"
        tableLabel={t.showTable}
        pace={0.55}
        rows={[
          { key: "groceries", name: c.groceries, spent: 2_480_000, budget: 3_000_000 },
          { key: "foodBeverage", name: c.foodBeverage, spent: 1_350_000, budget: 1_200_000 },
          { key: "transportation", name: c.transportation, spent: 980_000, budget: 1_500_000 },
          { key: "electricity", name: c.electricity, spent: 640_000, budget: null },
          { key: "fuel", name: c.fuel, spent: 300_000, budget: null },
          { key: "other", name: c.other, spent: 40_000, budget: null },
        ]}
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
          { kind: "bill", key: "water", billAppId: "water", name: "PDAM", amount: 185_000, currency: "IDR", days: -3, overdue: true, missed: 2 },
          { kind: "card", key: "visa", name: "Visa", amount: 4_870_000, days: 1 },
          { kind: "bill", key: "net", billAppId: "net", name: c.mobileInternet, amount: 350_000, currency: "IDR", days: 4, overdue: false, missed: 0 },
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
