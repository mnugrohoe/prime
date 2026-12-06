import "server-only";
import { cacheLife, cacheTag, revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { recordLog } from "./app-log";
import { copyListsToYearFiles } from "./sheet-lists";

// The server cache of the spreadsheet reads (owner 2026-12-06, docs/03-ARCHITECTURE.md "Cache").
// Each read that pages show is a `'use cache: remote'` function: on Vercel its result is shared by every
// server instance, so a page view rarely reaches Google Sheets (about 60 reads a minute for the whole
// household). Every write to the spreadsheets is a server action that calls `sheetsChanged()`, which
// expires the tag everywhere at once, so a save always shows on the next view. A hand edit in the sheet
// shows within a minute (`cacheLife` profile "sheets" in next.config.ts).
// Never cached: the raw rows (they grow with the years) and the reads a write checks before writing.

export const SHEETS_TAG = "sheets";

/** First line of every cached spreadsheet read, after the directive. */
export function sheetsCacheEntry(): void {
  cacheTag(SHEETS_TAG);
  cacheLife("sheets");
}

/** Server actions only: after any write to the spreadsheets, or a change of which spreadsheets are used. */
export function sheetsChanged(): void {
  updateTag(SHEETS_TAG);
  revalidatePath("/", "layout");
}

/**
 * Server actions only, after a list changes (category, account, analytics account): the older year
 * spreadsheets get the new copy once the response is sent (lib/sheet-lists.ts), so a 2025 row can use a
 * category added today. A failure is logged; the midnight job copies again.
 */
export function listsChanged(): void {
  after(async () => {
    try {
      const result = await copyListsToYearFiles();
      for (const f of result.failed) await recordLog("sheets.lists", `${f.table} → ${f.spreadsheetId}: ${f.reason}`);
    } catch (error) {
      await recordLog("sheets.lists", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
  });
}

/**
 * Runs a cached read and logs a failure with its real name and message: an error leaving a cached
 * function reaches the caller without its class, code or (in production) message. A failure is not cached.
 */
export async function loggedRead<T>(context: string, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`[sheets] ${context}: ${detail}`);
    await recordLog(context, detail);
    throw error;
  }
}
