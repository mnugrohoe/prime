// Pure login rules (docs/11-AUTH-SECURITY.md). No I/O here.

/** Failed logins in a row before the account locks (F6, 10: 3.1 #2). */
export const MAX_FAILED_ATTEMPTS = 5;

/** Routes reachable without a session, without the locale prefix. */
export const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password"] as const;

/** Where a signed-in user lands. */
export const HOME_PATH = "/dashboard";

export function isPublicPath(path: string): boolean {
  return (PUBLIC_PATHS as readonly string[]).includes(path);
}

/** Only a local, non-public path; another site, "//evil" or /login fall back to the dashboard. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return HOME_PATH;
  }
  const path = next.split(/[?#]/)[0]!;
  return isPublicPath(path) ? HOME_PATH : next;
}

/** A password reset, an Admin lock or "End sessions" raises the version and ends older sessions (Q78). */
export function sessionStillValid(tokenVersion: number, currentVersion: number, locked: boolean): boolean {
  return !locked && tokenVersion >= currentVersion;
}
