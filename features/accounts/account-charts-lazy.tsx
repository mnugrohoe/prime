"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// The chart library loads after the page (docs/17-PERFORMANCE.md §2.6): the balances come with the
// first screen, the charts follow. The placeholder keeps the chart's height so nothing jumps.

export const HistoryChart = dynamic(() => import("./account-charts").then((m) => m.HistoryChart), {
  ssr: false,
  // measured 2026-12-06 (audit 007 #2): 368 px on a phone (the change line and 44 px buttons wrap),
  // 300 px from md, 332 px from lg (taller chart)
  loading: () => <ChartPlaceholder height="h-[23rem] md:h-[18.75rem] lg:h-[20.75rem]" />,
});

export const FlowChart = dynamic(() => import("./account-charts").then((m) => m.FlowChart), {
  ssr: false,
  // 296 px on a phone (the 44 px table toggle), 272 px from md
  loading: () => <ChartPlaceholder height="h-[18.5rem] md:h-[17rem]" />,
});

export function ChartPlaceholder({ height }: { height: string }) {
  return <Skeleton className={`w-full rounded-lg ${height}`} />;
}
