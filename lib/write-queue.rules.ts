// Pure: the rules of the write journal (lib/write-queue.ts, owner 2026-12-09: journal + replay).

/** Tries before a queued write is given up and waits for an Admin's Sync now. */
export const MAX_WRITE_TRIES = 5;

/** Prisma request errors that pass with time: pool timeout, an expired transaction, a write conflict. */
const PASSING_PRISMA = new Set(["P2024", "P2028", "P2034"]);

/**
 * Whether a failed write will fail the same way every time, so it goes back to the person who saved
 * instead of waiting in the queue: a rule the row breaks (gsheet-orm VALIDATION or UNIQUE) or one the
 * database refuses (Prisma P2xxx: a unique index, a missing link, a value too long). Everything else (a
 * dropped connection, a timeout, an unknown error) is worth another try.
 */
export function isPermanentWriteError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  // a value Prisma refuses before sending anything (no code): wrong the same way on every try
  if ((error as { name?: unknown }).name === "PrismaClientValidationError") return true;
  const code = (error as { code?: unknown }).code;
  if (typeof code !== "string") return false;
  if (code === "VALIDATION" || code === "UNIQUE") return true;
  return /^P2\d{3}$/.test(code) && !PASSING_PRISMA.has(code);
}

/** The state of a queued write after one more failed try. */
export function afterFailure(tries: number, permanent: boolean): { tries: number; gaveUp: boolean } {
  const next = permanent ? Math.max(tries + 1, MAX_WRITE_TRIES) : tries + 1;
  return { tries: next, gaveUp: next >= MAX_WRITE_TRIES };
}
