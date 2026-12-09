import "server-only";
import { prisma } from "./prisma";
import { isMissingJournal, queuedWriteState, type QueuedWriteState } from "./write-queue.rules";

// What waits in the two queues, for Settings → Developer (owner 2026-12-09: "a queue job can be monitored
// in the dev UI"): saves in the write journal (lib/write-queue.ts) and changes waiting for the
// spreadsheets (`sync_outbox`, lib/sheet-sync.ts). Read only; only names, counts and error text.

export interface QueuedItem {
  id: string;
  tab: string;
  op: string;
  tries: number;
  queuedAt: Date;
  lastError: string | null;
}

export interface QueueSnapshot {
  writes: { total: number; items: (QueuedItem & { state: QueuedWriteState })[] };
  outbox: { total: number; items: QueuedItem[] };
}

export async function readQueues(limit = 50): Promise<QueueSnapshot> {
  const now = new Date();
  const [writes, writeTotal, outbox, outboxTotal] = await Promise.all([
    prisma()
      .write_queue.findMany({ orderBy: { id: "asc" }, take: limit })
      .catch((error: unknown) => (isMissingJournal(error) ? [] : Promise.reject(error))),
    prisma()
      .write_queue.count()
      .catch((error: unknown) => (isMissingJournal(error) ? 0 : Promise.reject(error))),
    prisma().sync_outbox.findMany({ orderBy: { id: "asc" }, take: limit }),
    prisma().sync_outbox.count(),
  ]);
  return {
    writes: {
      total: writeTotal,
      items: writes.map((w) => ({
        id: String(w.id),
        tab: w.tab,
        op: w.op,
        tries: w.tries,
        queuedAt: w.queued_at,
        lastError: w.last_error,
        state: queuedWriteState(w.tries, w.claimed_at, now),
      })),
    },
    outbox: {
      total: outboxTotal,
      items: outbox.map((o) => ({ id: String(o.id), tab: o.tab, op: o.op, tries: o.tries, queuedAt: o.queued_at, lastError: o.last_error })),
    },
  };
}
