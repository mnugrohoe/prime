import "server-only";
import { supabase } from "@/lib/supabase";
import { toIsoDay, todayIn } from "@/lib/dates";
import { listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { allTransactionRows } from "@/features/transactions";
import { listAccounts } from "./account.queries";
import { dailyHistory } from "./account-history.rules";

// The midnight job's history step (owner request 2026-12-06): balance and wealth by day, worked out
// from every row and stored in Supabase (migration 0013), so the accounts charts read a few hundred
// numbers instead of summing every row on each view. Runs after the rates step, so wealth uses the
// new rates. Replacing both tables in one transaction makes it safe to run twice.

/** The job runs at midnight WIB, so its "today" is the new day there. */
const JOB_TIME_ZONE = "Asia/Jakarta";

export async function rebuildHistory(): Promise<{ accountDays: number; wealthDays: number }> {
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
  const { error } = await supabase()
    .rpc("history_replace", { p_account_days: accountDays, p_wealth_days: wealthDays })
    .abortSignal(AbortSignal.timeout(60_000));
  if (error) throw new Error(error.message);
  return { accountDays: accountDays.length, wealthDays: wealthDays.length };
}
