import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

// The REST API (docs/18-REST-API.md) runs the app's own server actions, so a request with a key is
// checked by the same rules as the screens. While a request runs, this holds who sent it:
// `getCurrentUser` returns the key's user instead of reading the session cookie, and the few helpers
// that only work in a server action (`updateTag`) or that should run once per request (the copy to the
// spreadsheets, the history rebuild) ask `inApiRequest` first.

interface ApiRequestContext {
  keyId: string;
  /** The user the key signs in as, in the shape `getCurrentUser` returns. */
  user: unknown;
  /** Work already scheduled for after the response (`onceAfterResponse`). */
  scheduled: Set<string>;
}

const store = new AsyncLocalStorage<ApiRequestContext>();

export function runAsApi<T>(keyId: string, user: unknown, run: () => Promise<T>): Promise<T> {
  return store.run({ keyId, user, scheduled: new Set() }, run);
}

/** The key's user while an API request runs; undefined on pages and in server actions. */
export function apiUser(): unknown {
  return store.getStore()?.user;
}

/** The key an API request came with; undefined elsewhere. */
export function apiKeyId(): string | undefined {
  return store.getStore()?.keyId;
}

export function inApiRequest(): boolean {
  return store.getStore() !== undefined;
}

/**
 * True the first time `job` is asked for in an API request, false after: a bulk request of 200 rows
 * copies to the spreadsheets and rebuilds the history once, not 200 times. Always true elsewhere.
 */
export function onceAfterResponse(job: string): boolean {
  const context = store.getStore();
  if (!context) return true;
  if (context.scheduled.has(job)) return false;
  context.scheduled.add(job);
  return true;
}
