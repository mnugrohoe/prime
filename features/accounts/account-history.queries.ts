import "server-only";
import { supabase } from "@/lib/supabase";
import { recordLog } from "@/lib/app-log";
import { cacheTag } from "next/cache";
import { sheetsCacheEntry } from "@/lib/sheets-cache";
import { HISTORY_TAG } from "./account-history.job";
import type { WealthDay } from "./account-history.rules";

// Read side of the stored history (migrations 0013, 0014). Cached with the spreadsheet reads and under
// HISTORY_TAG, which a rebuild expires (the nightly job, or the background one after a save); the job
// also expires the spreadsheet tag. Null when Supabase does not answer, so the page still
// shows and the chart says it could not load.

/** Supabase answers at most 1000 rows per request: read in pages. */
const PAGE = 1000;
const TIMEOUT_MS = 10_000;

async function readPaged<T>(
  name: string,
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[] | null> {
  try {
    const all: T[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await page(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      all.push(...(data ?? []));
      if (!data || data.length < PAGE) return all;
    }
  } catch (error) {
    await recordLog(`history.${name}`, error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return null;
  }
}

export async function readWealthDays(): Promise<WealthDay[] | null> {
  "use cache: remote";
  sheetsCacheEntry();
  cacheTag(HISTORY_TAG);
  const rows = await readPaged<{ day: string; value_idr: number | string }>("wealth", (from, to) =>
    supabase()
      .from("wealth_day")
      .select("day, value_idr")
      .order("day")
      .range(from, to)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS)),
  );
  // numeric comes back as text when it is large
  return rows?.map((r) => ({ day: r.day, value_idr: Number(r.value_idr) })) ?? null;
}

export async function readAccountDays(appId: string): Promise<{ day: string; balance: number }[] | null> {
  "use cache: remote";
  sheetsCacheEntry();
  cacheTag(HISTORY_TAG);
  const rows = await readPaged<{ day: string; balance: number | string }>("account", (from, to) =>
    supabase()
      .from("account_day")
      .select("day, balance")
      .eq("account_app_id", appId)
      .order("day")
      .range(from, to)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS)),
  );
  return rows?.map((r) => ({ day: r.day, balance: Number(r.balance) })) ?? null;
}
