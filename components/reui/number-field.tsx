"use client";

import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import { MinusIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";

// ReUI number field (free, MIT), adapted to Prime (owner 2026-12-07: ReUI where it does more than shadcn,
// which has no number field). A whole number in a range with − and + beside it; arrow keys and the wheel
// step too. One size, the height, radius and rings of components/ui/input.tsx (DESIGN.md §9); the
// buttons reach 44 px under a finger. ReUI's sizes and scrub area are left out.

function NumberField({ className, ...props }: NumberFieldPrimitive.Root.Props) {
  return <NumberFieldPrimitive.Root className={cn("flex w-full flex-col", className)} data-slot="number-field" {...props} />;
}

function NumberFieldGroup({ className, ...props }: NumberFieldPrimitive.Group.Props) {
  return (
    <NumberFieldPrimitive.Group
      className={cn(
        "relative flex h-9 w-full items-stretch rounded-lg border border-input bg-input/30 transition-colors",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        "has-aria-invalid:border-destructive has-aria-invalid:ring-[3px] has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      data-slot="number-field-group"
      {...props}
    />
  );
}

const button =
  "relative flex w-9 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:after:absolute pointer-coarse:after:size-11 [&_svg]:size-4";

function NumberFieldDecrement({ className, ...props }: NumberFieldPrimitive.Decrement.Props) {
  return (
    <NumberFieldPrimitive.Decrement className={cn(button, "rounded-s-lg", className)} data-slot="number-field-decrement" {...props}>
      <MinusIcon aria-hidden />
    </NumberFieldPrimitive.Decrement>
  );
}

function NumberFieldIncrement({ className, ...props }: NumberFieldPrimitive.Increment.Props) {
  return (
    <NumberFieldPrimitive.Increment className={cn(button, "rounded-e-lg", className)} data-slot="number-field-increment" {...props}>
      <PlusIcon aria-hidden />
    </NumberFieldPrimitive.Increment>
  );
}

function NumberFieldInput({ className, ...props }: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      className={cn("w-full min-w-0 flex-1 bg-transparent px-2 text-center text-base tabular-nums outline-none md:text-sm", className)}
      data-slot="number-field-input"
      {...props}
    />
  );
}

export { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput };
