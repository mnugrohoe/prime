"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import type { SettingsState } from "./settings.actions";

/** Field errors of a VALIDATION or CONFLICT result, keyed by field name. */
export function fieldErrors(state: SettingsState): Record<string, string[]> {
  if (!state || state.ok) return {};
  return (state.error.details?.fields as Record<string, string[]> | undefined) ?? {};
}

/** A labelled field with an optional hint and error, wired for screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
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

/** "Saved" after success, or the error text; announced politely. */
export function FormStatus({
  state,
  saved,
  errors,
}: {
  state: SettingsState;
  saved: string;
  errors: Record<string, string>;
}) {
  if (!state) return null;
  if (state.ok)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {saved}
      </p>
    );
  return (
    <p role="alert" className="text-sm text-destructive">
      {errors[state.error.code] ?? errors.STORAGE}
    </p>
  );
}

/** A setting section: title and one line on the left on desktop, the form on the right. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 border-b py-6 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
