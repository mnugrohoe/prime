import type { ErrorCode } from "@/lib/action-result";

// The REST API's shapes (docs/18-REST-API.md §3). Pure, so they are tested without a server.

/** Error codes of the API: the server actions' codes and the ones only a request can cause. */
export type ApiErrorCode =
  | ErrorCode
  | "BAD_REQUEST"
  | "METHOD_NOT_ALLOWED"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED";

const statuses: Record<ApiErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  LINKED: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  VALIDATION: 422,
  RATE_MISSING: 422,
  LOCKED: 423,
  RATE_LIMITED: 429,
  STORAGE: 500,
  SHEETS_ACCESS: 503,
  SHEETS_BUSY: 503,
};

export function statusOf(code: ApiErrorCode): number {
  return statuses[code] ?? 500;
}

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

/** Requests a key may make in one minute. */
export const RATE_LIMIT = 120;
export const RATE_WINDOW_SECONDS = 60;
/** Items in one bulk request. */
export const BULK_MAX = 200;
/** Bytes in one request body. */
export const BODY_MAX = 1_000_000;
/** Rows on one page of a list. */
export const PAGE_DEFAULT = 50;
export const PAGE_MAX = 200;

/** Seconds until the rate window turns, for `Retry-After`. */
export function retryAfter(now: Date): number {
  return RATE_WINDOW_SECONDS - (Math.floor(now.getTime() / 1000) % RATE_WINDOW_SECONDS);
}

/**
 * The body as one item or many: an array is a bulk request of 1 to BULK_MAX items, an object is one item.
 * Anything else is refused with the reason.
 */
export function itemsOf(body: unknown): { bulk: boolean; items: unknown[] } | { error: string } {
  if (Array.isArray(body)) {
    if (body.length === 0) return { error: "Send at least one item." };
    if (body.length > BULK_MAX) return { error: `Send at most ${BULK_MAX} items in one request.` };
    return { bulk: true, items: body };
  }
  if (body !== null && typeof body === "object") return { bulk: false, items: [body] };
  return { error: "Send a JSON object, or an array of objects for many." };
}

/** Ids to delete: `?ids=a,b` or a body `{ "ids": [...] }`, 1 to BULK_MAX of them. */
export function idsOf(query: URLSearchParams, body: unknown): string[] | { error: string } {
  const fromBody = body && typeof body === "object" && !Array.isArray(body) ? (body as { ids?: unknown }).ids : undefined;
  const ids = fromBody !== undefined ? fromBody : listParam(query, "ids");
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || id === "")) return { error: "Send ids as a list of strings." };
  if (ids.length === 0 || ids.length > BULK_MAX) return { error: `Send 1 to ${BULK_MAX} ids.` };
  return [...new Set(ids as string[])];
}

/** A list parameter given as `a,b` or repeated (`x=a&x=b`); undefined when absent. */
export function listParam(query: URLSearchParams, name: string): string[] | undefined {
  const values = query.getAll(name).flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
  return values.length ? values : undefined;
}

/** A number parameter; undefined when absent, NaN when not a number (the schema refuses it). */
export function numberParam(query: URLSearchParams, name: string): number | undefined {
  const value = query.get(name);
  return value === null || value.trim() === "" ? undefined : Number(value);
}

/** Page size from `limit`: PAGE_DEFAULT when absent, refused outside 1 to PAGE_MAX. */
export function limitOf(query: URLSearchParams): number | { error: string } {
  const limit = numberParam(query, "limit");
  if (limit === undefined) return PAGE_DEFAULT;
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGE_MAX) return { error: `limit must be 1 to ${PAGE_MAX}.` };
  return limit;
}

/** Calendar-date fields (`date`, `startDate`, ...) go out as `yyyy-MM-dd`; other times in full ISO. */
const isDayField = (key: string) => key === "date" || /Date$/.test(key);

/** JSON.stringify replacer: dates in the API's two forms. */
export function jsonDates(this: unknown, key: string, value: unknown): unknown {
  const raw = (this as Record<string, unknown> | null)?.[key];
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return isDayField(key) ? raw.toISOString().slice(0, 10) : raw.toISOString();
  }
  return value;
}

/** The fields of `item` that `patch` changes, over its current values: what a PATCH saves. */
export function merged<T extends Record<string, unknown>>(current: T, patch: unknown): { value: T } | { error: string } {
  if (patch === null || typeof patch !== "object" || Array.isArray(patch)) return { error: "Send a JSON object with the fields to change." };
  const changes = Object.fromEntries(Object.entries(patch).filter(([key]) => key !== "appId"));
  return { value: { ...current, ...changes } };
}

/** The result of one item in a bulk request. */
export type ItemResult = { index: number; ok: true; data: unknown } | { index: number; ok: false; error: ApiError };

/** 200 when every item went through, 207 when some did, the first error's status when none did. */
export function bulkStatus(results: ItemResult[]): number {
  const failed = results.filter((r) => !r.ok);
  if (failed.length === 0) return 200;
  if (failed.length < results.length) return 207;
  const first = failed[0] as Extract<ItemResult, { ok: false }>;
  return statusOf(first.error.code);
}
