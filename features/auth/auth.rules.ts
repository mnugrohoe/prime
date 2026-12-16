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

/**
 * Routes that decide about the session themselves, so the proxy neither sends a visitor to the login page nor a signed-in user to
 * the dashboard. The OAuth consent page signs the member in on the page and keeps the client's request (docs/21-MCP-DOOR.md).
 */
export const OPEN_PATHS = ["/oauth/authorize"] as const;

export function isOpenPath(path: string): boolean {
  return (OPEN_PATHS as readonly string[]).includes(path);
}

/** Only a local, non-public path; another site, "//evil" or /login fall back to the dashboard. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return HOME_PATH;
  }
  const path = next.split(/[?#]/)[0]!;
  return isPublicPath(path) ? HOME_PATH : next;
}

/** The sign-in field takes a username or an email (owner 2026-12-06): an "@" means an email. */
export function loginKind(text: string): "email" | "username" {
  return text.includes("@") ? "email" : "username";
}

/** A password reset, an Admin lock or "End sessions" raises the version and ends older sessions (Q78). */
export function sessionStillValid(tokenVersion: number, currentVersion: number, locked: boolean): boolean {
  return !locked && tokenVersion >= currentVersion;
}
