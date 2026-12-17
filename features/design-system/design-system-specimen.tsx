"use client";

import { type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { cn } from "cn";
import { type DesignSection } from "./design-system.sections";
import type { ShowcaseText } from "./design-system-showcase";

// The frame of every specimen on the design system page (split from design-system-showcase.tsx).

/** What a specimen control does instead of its real action. */
export function sampleAction(text: ShowcaseText) {
  return () => toast.add({ title: text.t.sampleAction, type: "info" });
}

export function Section({ id, t, children }: { id: DesignSection; t: ShowcaseText["t"]; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-3 lg:scroll-mt-6">
      <div className="flex flex-col gap-1">
        <h3 id={`${id}-title`} className="text-base font-semibold">
          {t.sections[id].title}
        </h3>
        <p className="max-w-prose text-sm text-muted-foreground">{t.sections[id].note}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * One component on show: its name and file, then the live specimen. `className` goes through cn, so
 * `block` or `grid` replaces the default flex row (a plain string join kept `flex`, and charts then
 * shrank to their content instead of the parent width).
 */
export function Specimen({ name, file, children, className }: { name: string; file?: string; children: ReactNode; className?: string }) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-xl border">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-3 py-1.5 text-xs">
        <span className="font-medium">{name}</span>
        {file && <code className="text-muted-foreground">{file}</code>}
      </figcaption>
      <div className={cn("flex flex-wrap items-center gap-3 p-4", className)}>{children}</div>
    </figure>
  );
}
