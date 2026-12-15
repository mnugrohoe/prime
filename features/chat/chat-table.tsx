import { cn } from "cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// One table look for the chat: the bot's data answers and any table in a Markdown reply. It scrolls
// sideways inside its own frame, so a wide table never widens the page.

export type CellAlign = "left" | "center" | "right" | null;

const alignClass = (align: CellAlign) => (align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left");

export function ChatTable({ head, align, rows }: { head: React.ReactNode[]; align: CellAlign[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return (
    <div className="my-3 overflow-hidden rounded-lg border">
      <Table className="text-sm">
        <TableHeader className="bg-muted/50">
          <TableRow>
            {head.map((cell, n) => (
              <TableHead key={n} className={cn("h-9 px-3 font-medium whitespace-nowrap", alignClass(align[n]))}>
                {cell}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              {row.cells.map((cell, n) => (
                <TableCell key={n} className={cn("px-3 py-2 tabular-nums", alignClass(align[n]))}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
