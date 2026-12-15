"use client";

import { useState } from "react";
import { ChartColumnIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormSheetContent } from "@/components/device";
import { FlowChart } from "./account-charts-lazy";

/** A phone opens the in and out chart from the month table: the table already says the numbers (audit 013 A3). */
export function FlowSheet({ title, chart }: { title: string; chart: React.ComponentProps<typeof FlowChart> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setOpen(true)}>
        <ChartColumnIcon /> {title}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <FormSheetContent>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">{open && <FlowChart {...chart} />}</div>
        </FormSheetContent>
      </Sheet>
    </>
  );
}
