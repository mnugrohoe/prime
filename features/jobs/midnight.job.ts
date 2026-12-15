import "server-only";
import { revalidateTag } from "next/cache";
import { SHEETS_TAG } from "@/lib/sheets-cache";
import { recordLog } from "@/lib/app-log";
import { runSync } from "@/features/sync";
import { refreshRates } from "@/features/exchange-rates";
import { copyListsToYearFiles } from "@/lib/sheet-lists";
import { rebuildHistory } from "@/features/accounts";
import { finishJobRun, startJobRun } from "@/features/settings";
import { pruneApiWrites } from "@/features/api-keys";
import { relearnKeywords } from "@/features/categories";
import { runAutoPay } from "@/features/recurring";
import { syncReminders } from "@/features/reminders";
import { pruneChanges } from "@/lib/change-log";
import { pruneSessions } from "@/lib/sessions";

// The midnight job (R1.2, docs/05-API.md §4): 17:00 UTC, midnight WIB. Steps in order, each recorded,
// a failed step never stopping the next: rates first (queued for the spreadsheets like any save), then
// the sync with the spreadsheets (features/sync: changes still waiting go out, hand edits come in, the newer
// side wins; before the switch, the first import), whose read also gives hand-typed rows their app_id,
// then the payments of auto-pay bills (features/recurring/recurring.autopay.ts), then the lists copied
// into the older year spreadsheets (lib/sheet-lists.ts), so their formulas see the
// new rates; then balance and wealth by day for the accounts charts (features/accounts/account-history.job.ts);
// last, the words of the descriptions learned again for the category suggestion (features/categories/
// category.learn.ts, owner 2026-12-09). Reminder rows (features/reminders, R2.4) are written right after
// the cache expires. Safe to run twice: each step only refreshes or settles differences.

type Step = { ok: boolean; [key: string]: unknown };

async function run(name: string, step: () => Promise<Record<string, unknown> & { failed?: unknown[] }>): Promise<Step> {
  const started = Date.now();
  const ms = () => Date.now() - started;
  try {
    const out = await step();
    const ok = !Array.isArray(out.failed) || out.failed.length === 0;
    if (!ok) await recordLog(`job.midnight.${name}`, JSON.stringify(out.failed).slice(0, 1500));
    return { ok, ms: ms(), ...out };
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    await recordLog(`job.midnight.${name}`, reason);
    return { ok: false, ms: ms(), error: reason };
  }
}

export async function runMidnightJob(): Promise<{ status: "SUCCESS" | "FAILED"; steps: Record<string, Step> }> {
  const id = await startJobRun("MIDNIGHT");
  const steps: Record<string, Step> = {};
  steps.rates = await run("rates", async () => ({ ...(await refreshRates()) }));
  steps.sync = await run("sync", async () => {
    const out = await runSync();
    return { ...out, failed: out.failed };
  });
  // auto-pay bills paid by themselves today (owner 2026-12-09), before the history sums the day
  steps.autoPay = await run("autoPay", async () => ({ ...(await runAutoPay()) }));
  steps.lists = await run("lists", async () => ({ ...(await copyListsToYearFiles()) }));
  // new rates, hand edits and healed ids: pages read again on their next view
  revalidateTag(SHEETS_TAG, { expire: 0 });
  // after the expiry too, so it reads the sync's and auto pay's payments
  steps.reminders = await run("reminders", async () => ({ ...(await syncReminders()) }));
  // after the expiry, so it sums the rows at the new rates; then the charts read the new days
  steps.history = await run("history", async () => ({ ...(await rebuildHistory()) }));
  // the REST API's write log keeps 90 days (docs/18-REST-API.md §5)
  steps.apiLog = await run("apiLog", async () => {
    await pruneApiWrites();
    return {};
  });
  // the change history keeps a year
  steps.changeLog = await run("changeLog", async () => {
    await pruneChanges();
    return {};
  });
  // signed-out and expired devices
  steps.sessions = await run("sessions", async () => {
    await pruneSessions();
    return {};
  });
  // after the sync, so the hand-typed rows teach too (owner 2026-12-09)
  steps.keywords = await run("keywords", async () => ({ ...(await relearnKeywords()) }));
  revalidateTag(SHEETS_TAG, { expire: 0 });
  const status = Object.values(steps).every((s) => s.ok) ? "SUCCESS" : "FAILED";
  await finishJobRun(id, status, steps);
  return { status, steps };
}
