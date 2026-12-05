"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "cn"
import { SquareCheckBigIcon, SquareIcon, SquareMinusIcon } from "lucide-react"

// Prime (owner preference 2026-12-05, from the design draft's task list): the checkbox is the line
// icon itself, not a filled box. Unchecked is an empty square, checked the square with the large tick
// that runs out of its corner, and indeterminate ("some selected") the square with a dash, all 20 px
// in the icon set's stroke. Checked and indeterminate turn primary. Unchecked uses muted-foreground,
// not the draft's border color, so the empty box keeps 3:1 against the page (DESIGN.md §10).
// The hit area reaches past the icon (the ::after), as in shadcn's checkbox.

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "group/checkbox peer relative inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground transition-colors outline-none after:absolute after:-inset-x-3 after:-inset-y-2 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:text-destructive data-checked:text-primary data-indeterminate:text-primary [&_svg]:size-5 [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      <SquareIcon aria-hidden className="group-data-checked/checkbox:hidden group-data-indeterminate/checkbox:hidden" />
      <SquareCheckBigIcon
        aria-hidden
        className="hidden group-data-checked/checkbox:block group-data-indeterminate/checkbox:hidden"
      />
      <SquareMinusIcon aria-hidden className="hidden group-data-indeterminate/checkbox:block" />
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
