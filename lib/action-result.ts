import type { z } from "zod";
import { flattenError } from "zod";
import { recordLog } from "./app-log";

// Result shape of every server action (docs/05-API.md section 1).
// `message` is a short English fallback for logs; screens show the text for
// `code` from the i18n messages ("errors" in messages/en.json).

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "LINKED"
  | "RATE_MISSING"
  | "LOCKED"
  | "SHEETS_ACCESS"
  | "SHEETS_BUSY"
  | "STORAGE";

export interface ActionError {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ActionResult<never> {
  return { ok: false, error: { code, message, details } };
}

/** VALIDATION result with the field errors, for showing next to each field. */
export function validationFailed(error: z.ZodError): ActionResult<never> {
  return fail("VALIDATION", "Input rejected", {
    fields: flattenError(error).fieldErrors,
  });
}

/**
 * STORAGE result for a Sheets or Supabase failure. Logs the context and the
 * error name and message only, to the console and Settings → Developer; the raw error never
 * reaches the user.
 */
export function storageFailed(context: string, error: unknown): ActionResult<never> {
  const detail =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[storage] ${context}: ${detail}`);
  // after the response is decided; a failed log write is itself only printed (lib/app-log.ts)
  void recordLog(context, detail);
  return fail("STORAGE", "Storage request failed");
}
