import type { SyncStatus } from "./sync.job";

// Whether the sync with the spreadsheets needs an Admin's eye, for the notice on Home. Settings →
// Spreadsheets shows the whole state; Home only says that something is wrong, worst first. Errors in
// the log come first (owner, 2026-12-09): a save that failed is worse than a copy that waits. Only what
// needs someone shows, each with what to do (owner 2026-12-09); a write the journal still retries is a
// warning in the log, not an error, so it is not counted.

export type SyncNotice =
  | { kind: "notImported" }
  | { kind: "writes"; gaveUp: number }
  | { kind: "errors"; count: number }
  | { kind: "failed"; tabs: string[] }
  | { kind: "stuck"; count: number }
  | { kind: "dropsSkipped"; count: number }
  | { kind: "stale"; hours: number };

/** The nightly run may be late by this much before Home says so. */
export const STALE_HOURS = 36;

export function syncNotice(status: SyncStatus, now: Date): SyncNotice | null {
  const run = status.lastRun;
  if (status.master === "sheets") return run?.ok === false ? { kind: "failed", tabs: failedTabs(run) } : { kind: "notImported" };
  // a save that gave up is the worst: it is not in Prime. A save still waiting in the journal is retried by
  // itself and says nothing (owner 2026-12-09: "if still on queue silent it")
  if (status.writesGaveUp > 0) return { kind: "writes", gaveUp: status.writesGaveUp };
  if (status.recentErrors > 0) return { kind: "errors", count: status.recentErrors };
  if (run && !run.ok) return { kind: "failed", tabs: failedTabs(run) };
  if (status.waiting > 0 && status.lastError) return { kind: "stuck", count: status.waiting };
  const dropsSkipped = (run?.tabs ?? []).reduce((n, tab) => n + ("dropsSkipped" in tab ? tab.dropsSkipped : 0), 0);
  if (dropsSkipped > 0) return { kind: "dropsSkipped", count: dropsSkipped };
  const hours = run ? Math.floor((now.getTime() - new Date(run.at).getTime()) / 3_600_000) : Infinity;
  if (hours > STALE_HOURS) return { kind: "stale", hours: Number.isFinite(hours) ? hours : 0 };
  return null;
}

const failedTabs = (run: NonNullable<SyncStatus["lastRun"]>) => [...new Set(run.failed.map((f) => f.tab))];
