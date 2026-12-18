import "server-only";
import { becomeSupabaseFirst, dataMaster, type DataMaster } from "@/lib/data-store";
import { drainOutbox, importTab, outboxState, prefetchSheets, pullTab, syncSpecs, type TabPull } from "@/lib/sheet-sync";
import { prisma } from "@/lib/prisma";
import { countErrorsSince } from "@/lib/app-log";
import { retryAllWrites, writeQueueState } from "@/lib/write-queue";
// Every model must be registered before the sync walks them: the feature indexes load the model files.
import "@/features/accounts";
import "@/features/analytics-accounts";
import "@/features/assets";
import "@/features/budgets";
import "@/features/categories";
import "@/features/debts";
import "@/features/exchange-rates";
import "@/features/recurring";
import "@/features/fuel";
import "@/features/important-dates";
import "@/features/maintenance";
import "@/features/transactions";
import "@/features/vendors";

/** Tabs whose rows are fetched in one request (gsheet-orm readMany); small, so the rows are still fresh at each tab's turn. */
const PREFETCH_TABS = 8;

// The full sync (owner, 2026-12-06: Supabase first, the spreadsheets kept in step; docs/03-ARCHITECTURE.md
// §5). Run by the midnight job and by Settings → Spreadsheets → Sync now.
// - Before the switch (`data_master` 'sheets'): every tab is imported from its spreadsheet as it is.
//   When every tab came in, Supabase becomes the master for good.
// - After: queued changes go out first, then each tab is compared with its spreadsheet (hand edits come
//   in, the newer side wins), then what the comparison sent out is written.
// A failing tab never stops the others. The run is kept in `app_settings.data_sync` for Settings.

export interface SyncRun {
  kind: "import" | "sync";
  at: string;
  ok: boolean;
  /** 'supabase' once the first import has finished. */
  master: DataMaster;
  tabs: (TabPull | { tab: string; rows: number })[];
  pushed: number;
  failed: { tab: string; reason: string }[];
}

const reason = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

async function saveRun(run: SyncRun): Promise<void> {
  const value = run as unknown as object;
  const updated_at = new Date(run.at);
  await prisma().app_settings.upsert({ where: { key: "data_sync" }, create: { key: "data_sync", value, updated_at }, update: { value, updated_at } });
}

export async function runSync(): Promise<SyncRun> {
  const at = new Date().toISOString();
  const failed: SyncRun["failed"] = [];
  const tabs: SyncRun["tabs"] = [];

  if ((await dataMaster()) === "sheets") {
    for (const spec of syncSpecs()) {
      try {
        tabs.push(await importTab(spec));
      } catch (error) {
        failed.push({ tab: spec.name, reason: reason(error) });
      }
    }
    if (failed.length === 0) await becomeSupabaseFirst();
    const run: SyncRun = { kind: "import", at, ok: failed.length === 0, master: await dataMaster(), tabs, pushed: 0, failed };
    await saveRun(run);
    return run;
  }

  // the saves waiting in the write journal land first, those that gave up included, so the copy and
  // the pull below see them (lib/write-queue.ts)
  const replay = await retryAllWrites().catch((error) => ({ applied: 0, failed: 1, error }));
  if (replay.failed > 0) failed.push({ tab: "write_queue", reason: `${replay.failed} saves could not be written yet` });

  let pushed = 0;
  const push = async () => {
    const out = await drainOutbox();
    pushed += out.written.reduce((n, w) => n + w.saved + w.deleted + w.renamed, 0);
    failed.push(...out.failed.map((f) => ({ tab: f.tab, reason: f.reason })));
  };
  await push();
  // eight tabs at a time: their rows come in one request, and are still fresh when each one's turn comes
  const specs = syncSpecs();
  for (let i = 0; i < specs.length; i += PREFETCH_TABS) {
    const group = specs.slice(i, i + PREFETCH_TABS);
    await prefetchSheets(group);
    for (const spec of group) {
      try {
        tabs.push(await pullTab(spec));
      } catch (error) {
        failed.push({ tab: spec.name, reason: reason(error) });
      }
    }
  }
  await push();
  const run: SyncRun = { kind: "sync", at, ok: failed.length === 0, master: "supabase", tabs, pushed, failed };
  await saveRun(run);
  return run;
}

export interface SyncStatus {
  master: DataMaster;
  lastRun: SyncRun | null;
  waiting: number;
  lastError: string | null;
  /** Server errors (failed saves among them) in the last 24 hours, from the error log. */
  recentErrors: number;
  /** Saves in the write journal that wait for a replay, and those that used up their tries (lib/write-queue.ts). */
  writesWaiting: number;
  writesGaveUp: number;
}

/** For Settings → Spreadsheets. */
export async function getSyncStatus(): Promise<SyncStatus> {
  const [master, run, outbox, recentErrors, writes] = await Promise.all([
    dataMaster(),
    prisma().app_settings.findUnique({ where: { key: "data_sync" }, select: { value: true } }),
    outboxState().catch(() => ({ waiting: 0, lastError: null })),
    countErrorsSince(new Date(Date.now() - 24 * 3_600_000)).catch(() => 0),
    writeQueueState().catch(() => ({ waiting: 0, gaveUp: 0 })),
  ]);
  const value = run?.value as SyncRun | Record<string, never> | undefined;
  return { master, lastRun: value && "at" in value ? (value as SyncRun) : null, ...outbox, recentErrors, writesWaiting: writes.waiting, writesGaveUp: writes.gaveUp };
}
