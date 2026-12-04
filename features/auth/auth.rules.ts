// Pure login rules (docs/11-AUTH-SECURITY.md). No I/O here.

/** Failed logins in a row before the account locks (F6, 10: 3.1 #2). */
export const MAX_FAILED_ATTEMPTS = 5;

/** Routes reachable without a session, without the locale prefix. */
export const PUBLIC_PATHS = ["/login"] as const;

/** Where a signed-in user lands. */
export const HOME_PATH = "/dashboard";

export function isPublicPath(path: string): boolean {
  return (PUBLIC_PATHS as readonly string[]).includes(path);
}

/**
 * A safe place to return to after login: only a local path that is not public.
 * Anything else (another site, "//evil", the login page itself) falls back to the dashboard.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return HOME_PATH;
  }
  const path = next.split(/[?#]/)[0]!;
  return isPublicPath(path) ? HOME_PATH : next;
}

/**
 * Whether a session made with `tokenVersion` is still valid for a user whose current
 * version is `currentVersion` (Q78). A reset, an Admin lock or "End sessions" raises it.
 */
export function sessionStillValid(tokenVersion: number, currentVersion: number, locked: boolean): boolean {
  return !locked && tokenVersion >= currentVersion;
}
