"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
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
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `flex flex-col gap-2 ${className}` : "flex flex-col gap-2"}>
      <Label htmlFor={id}>{label}</Label>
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
