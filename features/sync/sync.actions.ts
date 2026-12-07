"use server";

import { requireAdmin } from "@/features/auth";
import { historyChanged } from "@/features/accounts";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { isSheetsQuota } from "@/lib/sheets-usage";
import { sheetsChanged } from "@/lib/sheets-cache";
import { runSync } from "./sync.job";

// Settings → Spreadsheets → Sync now (Admins): the nightly sync, run at once. Hand edits in a spreadsheet
// come in, and the first press before the switch imports everything (features/sync/sync.job.ts).

export async function syncNow(): Promise<ActionResult<null>> {
  await requireAdmin();
  try {
    const run = await runSync();
    // hand edits came in: every cached read and the balance history are of the old rows
    sheetsChanged();
    historyChanged();
    // Google's quota, after gsheet-orm's retries: nothing is lost, the rest follows at the next sync
    if (!run.ok && run.failed.every((f) => isSheetsQuota(new Error(f.reason)))) return fail("SHEETS_BUSY", "Google Sheets quota");
    if (!run.ok) return storageFailed("sync.now", new Error(run.failed.map((f) => `${f.tab}: ${f.reason}`).join("; ")));
    return ok(null);
  } catch (error) {
    if (isSheetsQuota(error)) return fail("SHEETS_BUSY", "Google Sheets quota");
    return storageFailed("sync.now", error);
  }
}
