import { createHash } from "node:crypto";
import { editableFields, toDbValue, fieldOf, type SchemaSpec } from "./data-store.rules";

// Supabase first, the spreadsheets kept in step (docs/03-ARCHITECTURE.md §5, owner 2026-12-06). Pure:
// what a spreadsheet row looked like when it last matched, and who wins when both sides changed.

/**
 * The values a person can type in a row, as one hash. Stored as `sheet_hash` whenever the row matches
 * its spreadsheet row, so a later difference in the spreadsheet is a hand edit.
 */
export function sheetHash(row: Record<string, unknown>, schema: SchemaSpec): string {
  const values = editableFields(schema).map((key) => {
    const value = toDbValue(row[key], fieldOf(schema[key]!));
    if (typeof value === "number") return Number(value.toFixed(6));
    if (typeof value === "string") return value.trim() === "" ? null : value;
    return value ?? null;
  });
  return createHash("sha1").update(JSON.stringify(values)).digest("hex");
}

/** A data row with what the sync knows about it. */
export interface DbSide {
  updatedAt: Date | null;
  /** When the row last matched its spreadsheet row; null: never. */
  syncedAt: Date | null;
  /** The spreadsheet values at `syncedAt`; null: unknown, compare with the row itself. */
  sheetHash: string | null;
  /** The hash of the row's own values (what it would look like in the spreadsheet). */
  ownHash: string;
}

export interface SheetSide {
  hash: string;
  /** The row's `updated_at` cell. A person (or a sheet script) can raise it to say "my edit is newer". */
  updatedAt: Date | null;
}

export type SyncAction =
  /** Copy the spreadsheet row into Supabase. */
  | { do: "pull"; conflict: boolean }
  /** Write the Supabase row to the spreadsheet. */
  | { do: "push"; conflict: boolean }
  /** Remove the row from Supabase: it was deleted in the spreadsheet. */
  | { do: "drop" }
  /** Both sides match. */
  | { do: "none" }
  /** A change for this row is still waiting to be copied; it goes first. */
  | { do: "wait" };

/**
 * Who wins for one row (owner: two-way, newest wins).
 * - Only the spreadsheet changed since the last match: its row comes in. A row added by hand comes in.
 * - Only the app changed: the row goes out. A row never copied goes out.
 * - Both: the newer wins. The app's time is `updated_at`; a hand edit has no time of its own, so it
 *   counts as made at the last match unless its `updated_at` cell was raised past that, and then the
 *   app wins. The losing values are reported (`conflict`).
 * - Gone from the spreadsheet after a match: deleted by hand, unless the app changed it since (then it
 *   goes out again, the app's change being the newer).
 */
/**
 * True while a queued rename still has to reach this tab in the spreadsheet. A rename in Supabase keeps
 * each row's updated_at, so until the spreadsheet has the new name a pull would read the old one as a
 * hand edit and bring it back (production, 2026-12-08). The tab waits for the next run instead.
 */
export function renamePending(tab: string, queuedRenames: string[], links: Record<string, { table: string }[]>): boolean {
  return queuedRenames.some((key) => key === tab || (links[key] ?? []).some((l) => l.table === tab));
}

export function decide(db: DbSide | null, sheet: SheetSide | null, waiting: boolean): SyncAction {
  if (waiting) return { do: "wait" };
  if (!db && !sheet) return { do: "none" };
  if (!db) return { do: "pull", conflict: false };
  const appChanged = !db.syncedAt || (db.updatedAt !== null && db.updatedAt.getTime() > db.syncedAt.getTime());
  if (!sheet) return db.syncedAt && !appChanged ? { do: "drop" } : { do: "push", conflict: false };
  const sheetChanged = sheet.hash !== (db.sheetHash ?? db.ownHash);
  if (!sheetChanged && !appChanged) return { do: "none" };
  if (!appChanged) return { do: "pull", conflict: false };
  if (!sheetChanged) return sheet.hash === db.ownHash ? { do: "none" } : { do: "push", conflict: false };
  if (sheet.hash === db.ownHash) return { do: "none" };
  const handTime = sheet.updatedAt && db.syncedAt && sheet.updatedAt.getTime() > db.syncedAt.getTime() ? sheet.updatedAt : null;
  const sheetNewer = handTime !== null && db.updatedAt !== null && handTime.getTime() > db.updatedAt.getTime();
  return sheetNewer ? { do: "pull", conflict: true } : { do: "push", conflict: true };
}

/**
 * Hand deletes are applied only when they look like a person's work: a spreadsheet that reads empty, or
 * loses more than a fifth of a tab at once (at least 5 rows), is more likely a wrong file or a broken
 * read, so nothing is deleted and the run says so.
 */
export function dropsLookSafe(drops: number, rowsInDb: number): boolean {
  if (drops === 0) return true;
  if (drops >= rowsInDb) return false;
  return drops < 5 || drops / rowsInDb <= 0.2;
}

/**
 * After a tab's push failed: is it worth trying its rows in smaller groups? Only when a row may be at
 * fault (a value refused, a duplicate, a date with no year spreadsheet, or an unknown error). Google's
 * quota or an outage (API), a missing Table or column (SCHEMA) or the settings (CONFIG) fail every row
 * the same way, and trying them one by one only spent the quota faster: the batch waits for the next run.
 */
export function worthSplitting(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return !(code === "API" || code === "SCHEMA" || code === "CONFIG");
}

/** A list cut in two halves: a failed batch is narrowed down in log2(n) tries, not n. */
export function halves<T>(items: T[]): [T[], T[]] {
  const middle = Math.ceil(items.length / 2);
  return [items.slice(0, middle), items.slice(middle)];
}
