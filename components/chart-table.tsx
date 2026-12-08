"use client";

import { useState } from "react";
import { TableIcon } from "lucide-react";
import { FormSheetContent } from "@/components/device";
import { Button } from "@/components/ui/button";
import { Sheet, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// The numbers behind a chart (DESIGN.md §9, every chart has a table view). Owner 2026-12-08: the table
// opens in a sheet instead of unfolding under the chart, so the card keeps its height; from the bottom on
// a phone, from the right on a computer (FormSheetContent). The chart may be drawn again on top, so the
// numbers are read beside the picture. The sheet's content is mounted only while it is open.

export function ChartTable({
  label,
  title,
  chart,
  columns,
  rows,
  format,
}: {
  /** The button's text, "Show as a table". */
  label: string;
  /** The sheet's title: the chart's own title; `label` when absent. */
  title?: string;
  /** The chart again, drawn above the table in the sheet. */
  chart?: React.ReactNode;
  columns: string[];
  /** Cells after the first are numbers. */
  rows: (string | number)[][];
  format: (value: number) => string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="min-h-11 self-start px-2 text-muted-foreground hover:text-foreground md:min-h-8"
      >
        <TableIcon aria-hidden /> {label}
      </Button>
      <FormSheetContent className="sm:max-w-xl">
        {open && (
          <>
            <SheetHeader>
              <SheetTitle>{title ?? label}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6">
              {chart && <div className="rounded-xl border p-3">{chart}</div>}
              <Table>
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
                        // cells are positional: the column order never changes
                        <TableCell key={i} className={i > 0 ? "text-right tabular-nums" : ""}>
                          {typeof cell === "number" ? format(cell) : cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </FormSheetContent>
    </Sheet>
  );
}
