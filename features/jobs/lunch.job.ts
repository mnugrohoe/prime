import "server-only";
import { revalidateTag } from "next/cache";
import { SHEETS_TAG } from "@/lib/sheets-cache";
import { recordLog } from "@/lib/app-log";
import { sendDigests, syncReminders } from "@/features/reminders";
import { finishJobRun, startJobRun } from "@/features/settings";

// The lunch job (R2.6, docs/13-INTEGRATIONS.md §6): 05:00 UTC, noon WIB. The reminder rows are refreshed
// first, so a bill paid this morning is not sent, then each member gets one digest by push and email.
// Safe to run twice: the digest skips a member who already got one today.

type Step = { ok: boolean; [key: string]: unknown };

async function run(name: string, step: () => Promise<Record<string, unknown>>): Promise<Step> {
  const started = Date.now();
  try {
    return { ok: true, ms: Date.now() - started, ...(await step()) };
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    await recordLog(`job.lunch.${name}`, reason);
    return { ok: false, ms: Date.now() - started, error: reason };
  }
}

export async function runLunchJob(origin: string): Promise<{ status: "SUCCESS" | "FAILED"; steps: Record<string, Step> }> {
  const id = await startJobRun("LUNCH");
  const steps: Record<string, Step> = {};
  // payments typed since the night are read again before the rows are settled
  revalidateTag(SHEETS_TAG, { expire: 0 });
  steps.reminders = await run("reminders", async () => ({ ...(await syncReminders()) }));
  steps.digest = await run("digest", async () => ({ ...(await sendDigests(origin)) }));
  const status = Object.values(steps).every((s) => s.ok) ? "SUCCESS" : "FAILED";
  await finishJobRun(id, status, steps);
  return { status, steps };
}
