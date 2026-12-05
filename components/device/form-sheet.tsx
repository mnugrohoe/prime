"use client";

import { cn } from "cn";
import { SheetContent } from "@/components/ui/sheet";
import { useDevice } from "./device-context";

// A form's sheet: from the bottom on a phone, within thumb reach and over the tab bar, from the right
// on a desktop (DESIGN.md §5). `className` sets the desktop width, such as `sm:max-w-lg`.

export function FormSheetContent({ className, ...props }: React.ComponentProps<typeof SheetContent>) {
  const phone = useDevice() === "phone";
  return (
    <SheetContent
      side={phone ? "bottom" : "right"}
      className={cn(
        "w-full overflow-y-auto",
        phone ? "max-h-[92svh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : className,
      )}
      {...props}
    />
  );
}
