
// What every chart shares (DESIGN.md §9, dataviz method): axis labels in the mono face, value labels in
// text ink (never the series color), short numbers for axes, and a table view of the data behind the
// chart for screen readers and anyone who wants the numbers. Specimens on /design/system.

/** 12 px, the smallest text Prime shows (DESIGN.md §4). */
export const axisTick = { fontFamily: "var(--font-mono)", fontSize: 12, fill: "var(--muted-foreground)" } as const;

/** Value labels on marks: text ink, never the series color. */
export const valueLabel = { ...axisTick, fill: "var(--foreground)" } as const;

/** `12,5 jt`, `12.5M`, `1250万`: short axis and label numbers in the reader's language. */
export function compactNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** The data behind a chart, in a sheet (components/chart-table.tsx, a client part). */
export { ChartTable } from "./chart-table";
