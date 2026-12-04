"use client";

import type { SettingsState } from "./settings.actions";

export { describedBy, Field } from "@/components/form-field";

/** Field errors of a VALIDATION or CONFLICT result, keyed by field name. */
export function fieldErrors(state: SettingsState): Record<string, string[]> {
  if (!state || state.ok) return {};
  return (state.error.details?.fields as Record<string, string[]> | undefined) ?? {};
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
