// When the "Add to Home Screen" guide offers itself (redesign stage 3; audit: it covered the page on the very
// first open). Pure: the guide opens on the third day the app is opened on a phone, once the person has seen
// Prime and come back to it, not on arrival. Settings → Profile opens it at any time.

/** The day of opening on which the guide is offered. */
export const INSTALL_OFFER_DAY = 3;

/**
 * The distinct days Prime was opened (yyyy-MM-dd, oldest first, at most INSTALL_OFFER_DAY kept) with today
 * added, and whether this opening is the one to offer the guide on.
 */
export function installVisit(days: readonly string[], today: string): { days: string[]; offer: boolean } {
  const known = days.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
  const next = (known.includes(today) ? known : [...known, today]).slice(-INSTALL_OFFER_DAY);
  return { days: next, offer: next.length >= INSTALL_OFFER_DAY };
}

/** The stored list, read safely: anything that is not a list of strings counts as no days yet. */
export function parseDays(stored: string | null): string[] {
  if (!stored) return [];
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) ? value.filter((day): day is string => typeof day === "string") : [];
  } catch {
    return [];
  }
}
