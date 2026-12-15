// The instant notice must not become spam (owner 2026-12-15: three transactions, three notices). A member
// who got one in the last 10 minutes gets no other; the device also shows one notice per kind (lib/push.ts).
// Pure.

export const INSTANT_WINDOW_MS = 10 * 60 * 1000;

/** When a notice sent at `lastSent` still counts as recent. */
export function instantCutoff(now: Date, windowMs = INSTANT_WINDOW_MS): Date {
  return new Date(now.getTime() - windowMs);
}

/** Who still gets the notice: everyone but those who were sent one inside the window. */
export function withoutRecent(userIds: string[], recent: ReadonlySet<string>): string[] {
  return userIds.filter((id) => !recent.has(id));
}
