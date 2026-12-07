import "server-only";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { supabase } from "@/lib/supabase";
import { recordLog } from "@/lib/app-log";
import { onceAfterResponse } from "@/lib/api-context";
import { toIsoDay, todayIn } from "@/lib/dates";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { allTransactionRows } from "@/features/transactions";
import { listAccounts } from "./account.queries";
import { dailyHistory } from "./account-history.rules";

// Balance and wealth by day (owner request 2026-12-06), worked out from every row and stored in Supabase
// (migrations 0013, 0014), so the accounts charts read a few hundred numbers instead of summing every row
// on each view. Rebuilt by the midnight job after its rates step, and in the background after each save
// that can move a balance (`historyChanged`), so older days follow an edit within seconds.

/** The job runs at midnight WIB, so its "today" is the new day there. */
const JOB_TIME_ZONE = "Asia/Jakarta";

/** Tag of the cached history reads (account-history.queries.ts). */
export const HISTORY_TAG = "history";

export async function rebuildHistory(): Promise<{ accountDays: number; wealthDays: number; skipped: boolean }> {
  // taken before reading: a run that read earlier never replaces one that read later (migration 0014)
  const startedAt = new Date().toISOString();
  const [rows, categories, accounts, rates] = await Promise.all([allTransactionRows(), listCategories(), listAccounts(), getRates()]);
  const byId = new Map(categories.map((c) => [c.appId, c]));
  const { accountDays, wealthDays } = dailyHistory(
    rows,
    (id) => byId.get(id)?.type,
    (id) => byId.get(id)?.inWealth,
    accounts,
    rates,
    toIsoDay(todayIn(JOB_TIME_ZONE)),
  );
  const { data, error } = await supabase()
    .rpc("history_replace", { p_account_days: accountDays, p_wealth_days: wealthDays, p_started_at: startedAt })
    .abortSignal(AbortSignal.timeout(60_000));
  if (error) throw new Error(error.message);
  try {
    revalidateTag(HISTORY_TAG, { expire: 0 });
  } catch (refused) {
    // Next refuses when the page closed during a long action (a slow Sync now): the request is back in
    // its render phase while this runs after it. The new days are stored; the cached reads refresh
    // within a minute (cacheLife "sheets", revalidate 60), so this is not an error (R1.11 check 2026-12-07).
    console.warn(`[history] cache not expired: ${refused instanceof Error ? refused.message.split("\n")[0] : String(refused)}`);
  }
  return { accountDays: accountDays.length, wealthDays: wealthDays.length, skipped: data === -1 };
}

/**
 * Server actions only, after a write that can move a balance or wealth (a transaction, a category's type
 * or wealth flag, the spreadsheets in use): the history is rebuilt once the response is sent. A failure
 * is logged; the midnight job rebuilds again.
 */
export function historyChanged(): void {
  if (!onceAfterResponse("history")) return;
  after(async () => {
    try {
      await rebuildHistory();
    } catch (error) {
      await recordLog("history.rebuild", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
  });
}
