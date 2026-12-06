"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// The chart library loads after the page (docs/17-PERFORMANCE.md §2.6): the balances come with the
// first screen, the charts follow. The placeholder keeps the chart's height so nothing jumps.

export const HistoryChart = dynamic(() => import("./account-charts").then((m) => m.HistoryChart), {
  ssr: false,
  loading: () => <ChartPlaceholder height="h-[18.75rem] lg:h-[20.75rem]" />,
});

export const FlowChart = dynamic(() => import("./account-charts").then((m) => m.FlowChart), {
  ssr: false,
  loading: () => <ChartPlaceholder height="h-[17rem]" />,
});

export function ChartPlaceholder({ height }: { height: string }) {
  return <Skeleton className={`w-full rounded-lg ${height}`} />;
}
