"use client";

import { InfoIcon } from "lucide-react";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// An explanation kept out of sight until asked (DESIGN.md §5 Clean screens, owner 2026-12-08): a small ⓘ
// button after a title, opening the text in a popover on tap, click, Enter or Space; Escape closes it. A
// popover, not a tooltip, because a tooltip never opens under a finger. The button's name is "About
// <title>", so a screen reader hears what it explains; the hit area is 44 px on a phone, 32 px on a
// computer, while the icon stays small.

export function InfoTip({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          "-my-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground md:size-8",
          className,
        )}
      >
        <InfoIcon aria-hidden className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-[min(20rem,calc(100vw-2rem))] gap-2 p-3 text-sm leading-relaxed">
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** A title with its info tip right after it, on one line. `as` keeps the outline's heading level. */
export function TitleWithTip({
  as: Heading = "h1",
  id,
  title,
  tip,
  aboutLabel,
  className,
}: {
  as?: "h1" | "h2" | "h3";
  id?: string;
  title: React.ReactNode;
  /** The explanation; no tip when empty. */
  tip?: React.ReactNode;
  /** "About {title}" in the reader's language. */
  aboutLabel: string;
  className?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-0.5">
      <Heading id={id} className={cn("min-w-0", className)}>
        {title}
      </Heading>
      {tip ? <InfoTip label={aboutLabel}>{tip}</InfoTip> : null}
    </div>
  );
}
