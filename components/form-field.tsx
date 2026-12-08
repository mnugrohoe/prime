"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { InfoTip } from "@/components/info-tip";
import type { ActionResult } from "@/lib/action-result";

// Form pieces shared by every feature's forms (DESIGN.md §10: a visible label, errors read aloud).

/** Field errors of a VALIDATION result, keyed by field name; empty otherwise. */
export function fieldErrorsOf(result: ActionResult<unknown> | null | undefined): Record<string, string[]> {
  if (!result || result.ok) return {};
  return (result.error.details?.fields as Record<string, string[]> | undefined) ?? {};
}

/** A labelled field with an optional hint and error, wired for screen readers. */
export function Field({
  id,
  label,
  hint,
  tip,
  tipLabel,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  /** An explanation in an info tip after the label instead of a line under the field (owner 2026-12-08). */
  tip?: string;
  /** The tip button's name, "About {label}". */
  tipLabel?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {tip ? (
        <span className="flex items-center gap-1">
          <Label htmlFor={id}>{label}</Label>
          <InfoTip label={tipLabel ?? label}>{tip}</InfoTip>
        </span>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria props for an input inside `Field`. */
export function describedBy(id: string, error: string | undefined, hint?: string) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}
