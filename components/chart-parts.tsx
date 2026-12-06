import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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

/** The data behind a chart, folded under its label. Cells after the first are numbers. */
export function ChartTable({
  label,
  columns,
  rows,
  format,
}: {
  label: string;
  columns: string[];
  rows: (string | number)[][];
  format: (value: number) => string;
}) {
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-2.5 text-muted-foreground hover:text-foreground md:min-h-0 md:py-0">{label}</summary>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c} className="not-first:text-right">
                {c}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={String(row[0])}>
              {row.map((cell, i) => (
                <TableCell key={i} className={i > 0 ? "text-right tabular-nums" : ""}>
                  {typeof cell === "number" ? format(cell) : cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  );
}
