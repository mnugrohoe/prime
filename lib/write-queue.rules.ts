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

/** Postgres codes for a table or function that is not there: 42P01 undefined table, 42883 undefined function. */
const MISSING_OBJECT = new Set(["42P01", "42883"]);

/**
 * Whether the journal is not there yet: migration 0002 has not run on this database. A model query says
 * so with Prisma P2021; a raw query (the `write_claim` function) with P2010 and the Postgres code in its
 * cause (hotfix 2026-12-09: before, every replay on such a database logged an error, and Home warned Admins).
 */
export function isMissingJournal(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2021") return true;
  if (code !== "P2010") return false;
  const meta = (error as { meta?: { code?: unknown; driverAdapterError?: { cause?: { code?: unknown } } } }).meta;
  const pgCode = meta?.driverAdapterError?.cause?.code ?? meta?.code;
  return typeof pgCode === "string" && MISSING_OBJECT.has(pgCode);
}

/** A journal entry as the Developer page shows it (owner 2026-12-09: queued saves are watched there, silent elsewhere). */
export type QueuedWriteState = "applying" | "waiting" | "gaveUp";

/**
 * Applying: a save or replay holds it (claimed less than five minutes ago, as `write_claim` frees it after);
 * gave up: it used its tries and waits for Sync now; else waiting for the next replay.
 */
export function queuedWriteState(tries: number, claimedAt: Date | null, now: Date): QueuedWriteState {
  if (tries >= MAX_WRITE_TRIES) return "gaveUp";
  if (claimedAt && now.getTime() - claimedAt.getTime() < 5 * 60_000) return "applying";
  return "waiting";
}
