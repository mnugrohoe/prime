import "server-only";
import type { RequestEvent } from "@mnugrohoe/gsheet-orm";
import { recordLog } from "./app-log";
export { isSheetsQuota } from "./sheets-usage.rules";

// The read budget (R1.10, docs/03-ARCHITECTURE.md "Read budget"). The service account may make about 60
// reads and 60 writes a minute. Since Supabase first, pages make none: Google Sheets is reached only by
// the sync once a save is sent, the nightly job, and an Admin's Settings → Spreadsheets. gsheet-orm
// retries a 429 with waits of 5 to 30 s. This counts what reaches Google, on this server instance:
// a 429 is logged (once a minute), and with PRIME_LOG_SHEETS=1 every request is printed, to measure a page.

const WINDOW_MS = 60_000;
const recent: { at: number; kind: RequestEvent["kind"] }[] = [];
let lastQuotaLog = 0;

/** `ClientOptions.onRequest` for every Sheets client of the app. */
export function onSheetsRequest(event: RequestEvent): void {
  const now = Date.now();
  recent.push({ at: now, kind: event.kind });
  while (recent.length > 0 && recent[0]!.at < now - WINDOW_MS) recent.shift();
  if (process.env.PRIME_LOG_SHEETS === "1") {
    console.info(`[sheets] ${event.kind} ${event.method} ${event.status ?? "-"} ${event.ms} ms (attempt ${event.attempt})`);
  }
  if (event.status === 429 && now - lastQuotaLog > WINDOW_MS) {
    lastQuotaLog = now;
    const used = sheetsRequestsLastMinute();
    void recordLog(
      "sheets.quota",
      `Google Sheets quota hit on ${event.method} (${event.kind}, attempt ${event.attempt}); this server made ${used.read} reads and ${used.write} writes in the last minute. gsheet-orm waits and retries.`,
      "warn",
    );
  }
}

/** Requests this server instance made to Google Sheets in the last minute. */
export function sheetsRequestsLastMinute(): { read: number; write: number } {
  const since = Date.now() - WINDOW_MS;
  const inWindow = recent.filter((r) => r.at >= since);
  return { read: inWindow.filter((r) => r.kind === "read").length, write: inWindow.filter((r) => r.kind === "write").length };
}
