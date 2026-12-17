// Pure login rules (docs/11-AUTH-SECURITY.md). No I/O here.

/** Failed logins in a row before the account locks (F6, 10: 3.1 #2). */
export const MAX_FAILED_ATTEMPTS = 5;

/** Minutes a lock from wrong passwords lasts; it then ends by itself (owner 2026-12-17, audit S4). */
export const LOCK_MINUTES = 15;

/**
 * Whether a login is locked now. A lock from wrong passwords (the count at the limit) ends by itself after
 * LOCK_MINUTES, so someone who guesses wrong on purpose cannot keep a member out. A lock set by an Admin
 * (the count set back to 0 when it is set) stays until an Admin lifts it.
 */
export function lockedNow(lockedAt: Date | null, failedAttempts: number, now: Date = new Date()): boolean {
  if (!lockedAt) return false;
  if (failedAttempts < MAX_FAILED_ATTEMPTS) return true;
  return now.getTime() - lockedAt.getTime() < LOCK_MINUTES * 60_000;
}

/**
 * Whether a login carries an Admin's lock (the count below the limit), as opposed to a lock from wrong passwords.
 * Only an Admin's lock ends the member's sessions, API keys, connected AI apps, Telegram chat and notices: anyone
 * who knows a username can cause a lock from wrong passwords, so that lock only holds back password sign-in
 * (Cloudflare audit, 2026-12-17).
 */
export function adminLocked(lockedAt: Date | null, failedAttempts: number): boolean {
  return lockedAt !== null && failedAttempts < MAX_FAILED_ATTEMPTS;
}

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

/**
 * Only a local, non-public path; another site, "//evil" or /login fall back to the dashboard. Control
 * characters are refused too: a browser drops a tab or line break from an address, so "/\t/evil" would
 * become "//evil" (audit S5, 2026-12-17).
 */
export function safeNextPath(next: unknown): string {
  if (
    typeof next !== "string" ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(next)
  ) {
    return HOME_PATH;
  }
  const path = next.split(/[?#]/)[0]!;
  return isPublicPath(path) ? HOME_PATH : next;
}

/**
 * Whether a stored email is the one typed, whatever the case. The lookup in the database matches without case
 * through ILIKE, where "%" and "_" match anything, so every match is checked again here (Cloudflare audit O-004).
 */
export function sameEmail(stored: string | null, typed: string): boolean {
  return stored !== null && stored.toLowerCase() === typed.trim().toLowerCase();
}

/** The sign-in field takes a username or an email (owner 2026-12-06): an "@" means an email. */
export function loginKind(text: string): "email" | "username" {
  return text.includes("@") ? "email" : "username";
}

/** A password reset, an Admin lock or "End sessions" raises the version and ends older sessions (Q78). */
export function sessionStillValid(tokenVersion: number, currentVersion: number, locked: boolean): boolean {
  return !locked && tokenVersion >= currentVersion;
}

/** "Forgot password?" sends at most this many links to one login an hour, and not twice within the gap (audit S4). */
export const RESET_LINKS_PER_HOUR = 3;
export const RESET_GAP_MINUTES = 2;

/** True when another reset link may go out now, given when the earlier links of the last hour were made. */
export function mayResendReset(sentAt: Date[], now: Date): boolean {
  const hour = sentAt.filter((at) => now.getTime() - at.getTime() < 60 * 60_000);
  if (hour.length >= RESET_LINKS_PER_HOUR) return false;
  return !hour.some((at) => now.getTime() - at.getTime() < RESET_GAP_MINUTES * 60_000);
}
