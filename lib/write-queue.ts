import "server-only";
import { recordLog } from "./app-log";
import { authorStatement, currentAuthor, type Author } from "./change-author";
import { dataTable } from "./data-store.rules";
import type { Prisma } from "./generated/prisma/client";
import { prisma } from "./prisma";
import { dbRow, plainRows } from "./prisma-rows";
import { afterFailure, isMissingJournal, isPermanentWriteError, MAX_WRITE_TRIES } from "./write-queue.rules";

// The write journal (owner, 2026-12-09: journal + replay; migration 0002_write_queue). A save to a
// `data_<tab>` table is written to `write_queue` first, as the rows or the change the table will hold,
// then applied in one database transaction with its removal from the journal and its entries in
// `sync_outbox` (the copy to the spreadsheets). So a write is either applied and queued for the
// spreadsheets, or still in the journal: never half. A write whose apply fails for a passing reason
// stays, the save answers as done, and `replayWrites` applies it after the next save, on Sync now and at
// midnight, up to MAX_WRITE_TRIES, silently (a warning in the log; Settings → Developer → Queues shows it);
// Home tells Admins only once one gives up. A write that can never pass (a
// unique name, a missing link) goes back to the person who saved, as before.
// The journal is in Supabase too: when Supabase cannot be reached at all, the save fails with a message.

type Rec = Record<string, unknown>;
type Tx = Prisma.TransactionClient;

/** One write with its author (`by`, for the change history; absent on entries journaled before it). */
type Journaled = WritePayload & { by?: Author };

/** One write, in the plain shape the table holds (days as text, `app_id`, `updated_at` set). */
export type WritePayload =
  | { op: "create"; rows: Rec[] }
  | { op: "update"; ids: string[]; patch: Rec; hints: Record<string, string | null> }
  /** Rows that each get their own change (the legs of a split, a bulk PATCH): one journal entry for all. */
  | { op: "updateEach"; items: { id: string; patch: Rec; hint: string | null }[] }
  | { op: "delete"; ids: string[]; hints: Record<string, string | null> };

interface OutboxRow {
  tab: string;
  app_id: string;
  op: "save" | "delete";
  hint: string | null;
}

const chunks = <T>(items: T[], size = 200): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

/** The Prisma methods a write calls on a `data_<tab>` model, inside a transaction. */
interface TableDelegate {
  createManyAndReturn(args: Rec): Promise<Rec[]>;
  updateManyAndReturn(args: Rec): Promise<Rec[]>;
  deleteMany(args: Rec): Promise<{ count: number }>;
}
const tableIn = (tx: Tx, table: string): TableDelegate => (tx as unknown as Record<string, TableDelegate>)[table]!;

/** Applies one write inside a transaction; returns the rows as written and what the spreadsheets get. */
async function apply(tx: Tx, tab: string, payload: WritePayload): Promise<{ rows: Rec[]; outbox: OutboxRow[] }> {
  const table = dataTable(tab);
  const model = tableIn(tx, table);
  if (payload.op === "create") {
    // a replay of a write already applied skips its rows
    const rows = await model.createManyAndReturn({ data: payload.rows.map((r) => dbRow(table, r)), skipDuplicates: true });
    return {
      rows: plainRows(table, rows),
      outbox: payload.rows.map((r) => ({ tab, app_id: r.app_id as string, op: "save", hint: null })),
    };
  }
  if (payload.op === "update") {
    const rows: Rec[] = [];
    for (const part of chunks(payload.ids)) {
      rows.push(...plainRows(table, await model.updateManyAndReturn({ where: { app_id: { in: part } }, data: dbRow(table, payload.patch) })));
    }
    return { rows, outbox: payload.ids.map((id) => ({ tab, app_id: id, op: "save", hint: payload.hints[id] ?? null })) };
  }
  if (payload.op === "updateEach") {
    // one statement per row, all in the one transaction: the changes differ, so they cannot share one
    const rows: Rec[] = [];
    for (const item of payload.items) {
      rows.push(...plainRows(table, await model.updateManyAndReturn({ where: { app_id: item.id }, data: dbRow(table, item.patch) })));
    }
    return { rows, outbox: payload.items.map((item) => ({ tab, app_id: item.id, op: "save", hint: item.hint })) };
  }
  for (const part of chunks(payload.ids)) await model.deleteMany({ where: { app_id: { in: part } } });
  return { rows: [], outbox: payload.ids.map((id) => ({ tab, app_id: id, op: "delete", hint: payload.hints[id] ?? null })) };
}

/** Applies a write, its outbox entries and (when it was journaled) its removal from the journal, at once. */
async function applyAndSettle(id: bigint | null, tab: string, payload: Journaled): Promise<Rec[]> {
  const { rows } = await prisma().$transaction(
    async (tx) => {
      await authorStatement(tx, payload.by ?? { source: "unknown", userId: null, keyId: null });
      const out = await apply(tx, tab, payload);
      for (const part of chunks(out.outbox, 500)) await tx.sync_outbox.createMany({ data: part.map((e) => dbRow("sync_outbox", { ...e })) as never });
      if (id !== null) await tx.write_queue.delete({ where: { id } });
      return out;
    },
    { timeout: 20_000 },
  );
  return rows;
}

const describe = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message.split("\n").at(-1)}` : String(error));

/**
 * Journals a write and applies it. Returns the rows as written, or null when the apply failed for a
 * passing reason: the write then waits in the journal for a replay. Throws when the journal cannot be
 * written (Supabase unreachable) or the write can never pass.
 */
export async function writeThrough(tab: string, write: WritePayload): Promise<Rec[] | null> {
  const payload: Journaled = { ...write, by: await currentAuthor() };
  let id: bigint | null = null;
  try {
    const entry = await prisma().write_queue.create({
      // the column allows create, update and delete (migration 0002); the payload says which update it is
      data: { tab, op: payload.op === "updateEach" ? "update" : payload.op, payload: payload as unknown as Prisma.InputJsonValue, claimed_at: new Date() },
      select: { id: true },
    });
    id = entry.id;
  } catch (error) {
    // before the migration has run on this database: write as before, without the journal
    if (!isMissingJournal(error)) throw error;
  }
  try {
    const rows = await applyAndSettle(id, tab, payload);
    scheduleAfterSave();
    return rows;
  } catch (error) {
    const permanent = isPermanentWriteError(error);
    if (id === null) throw error;
    if (permanent) {
      await prisma().write_queue.delete({ where: { id } }).catch(() => undefined);
      throw error;
    }
    // the claim is let go; if even that fails, it frees itself after five minutes
    await prisma()
      .write_queue.update({ where: { id }, data: { claimed_at: null, tries: 1, last_error: describe(error).slice(0, 500) } })
      .catch(() => undefined);
    // waiting is not a failure: a warning in the log, not counted on Home (owner 2026-12-09)
    await recordLog("writes.queued", `${tab} ${payload.op}: ${describe(error)}`.slice(0, 1500), "warn");
    scheduleAfterSave();
    return null;
  }
}

/**
 * Once the response is sent: waiting writes are replayed, then the queue to the spreadsheets is copied.
 * Outside a request (a script) the next save or the midnight job does it.
 */
export function scheduleAfterSave(): void {
  void (async () => {
    try {
      // loaded here, not at the top: the sheet scripts load this file outside Next.js
      const { after } = await import("next/server");
      if (!(await import("./api-context")).onceAfterResponse("outbox")) return;
      after(async () => {
        await replayWrites();
        await (await import("./sheet-sync")).drainOutbox();
      });
    } catch {
      // outside a request
    }
  })();
}

export interface ReplayResult {
  applied: number;
  failed: number;
}

let replaying: Promise<ReplayResult> | null = null;

/**
 * Applies the waiting writes, oldest first. One run per server instance at a time. Never throws: a write
 * that fails again counts a try, and one that reaches MAX_WRITE_TRIES (or can never pass) waits for an
 * Admin's Sync now. Each failure is logged.
 */
export function replayWrites(): Promise<ReplayResult> {
  if (replaying) return replaying;
  replaying = (async () => {
    const result: ReplayResult = { applied: 0, failed: 0 };
    try {
      for (let round = 0; round < 20; round++) {
        const claimed = await prisma().$queryRaw<{ id: bigint; tab: string; payload: WritePayload; tries: number }[]>`
          select id, tab, payload, tries from public.write_claim(${50}::integer, ${MAX_WRITE_TRIES}::integer)`;
        // each write in its own transaction, so one bad write never holds back the others; the failures of a
        // round are recorded together: one update and a log line per kind, not two writes per failure
        const failures: { id: string; tries: number; error: string; gaveUp: boolean; what: string }[] = [];
        for (const entry of claimed) {
          try {
            await applyAndSettle(entry.id, entry.tab, entry.payload);
            result.applied++;
          } catch (error) {
            result.failed++;
            const next = afterFailure(entry.tries, isPermanentWriteError(error));
            failures.push({ id: String(entry.id), tries: next.tries, error: describe(error).slice(0, 500), gaveUp: next.gaveUp, what: `${entry.tab} ${entry.payload.op}` });
          }
        }
        if (failures.length) await settleFailures(failures);
        if (claimed.length < 50) break;
      }
    } catch (error) {
      // the journal itself cannot be read (Supabase unreachable, or before the migration): the next run tries
      if (!isMissingJournal(error)) await recordLog("writes.replay", describe(error), "warn");
    }
    return result;
  })().finally(() => {
    replaying = null;
  });
  return replaying;
}

/** Lets go of the failed writes of a replay round in one statement, and logs them in one line per kind. */
async function settleFailures(failures: { id: string; tries: number; error: string; gaveUp: boolean; what: string }[]): Promise<void> {
  const rows = JSON.stringify(failures.map((f) => ({ id: f.id, tries: f.tries, last_error: f.error })));
  await prisma()
    .$executeRaw`update public.write_queue as w set claimed_at = null, tries = v.tries, last_error = v.last_error
      from jsonb_to_recordset(${rows}::jsonb) as v(id bigint, tries integer, last_error text) where w.id = v.id`
    .catch(() => undefined);
  for (const gaveUp of [true, false]) {
    const some = failures.filter((f) => f.gaveUp === gaveUp);
    if (!some.length) continue;
    const lines = some.map((f) => `${f.what}: ${f.error}`).join("\n");
    await recordLog(gaveUp ? "writes.gaveUp" : "writes.retry", `${some.length} write(s)\n${lines}`.slice(0, 1500), gaveUp ? "error" : "warn");
  }
}

/** Writes still waiting, and those that used up their tries. */
export async function writeQueueState(): Promise<{ waiting: number; gaveUp: number; lastError: string | null }> {
  try {
    const [waiting, gaveUp, last] = await Promise.all([
      // tries 0 is a save applying right now, not a write that waits
      prisma().write_queue.count({ where: { tries: { gte: 1, lt: MAX_WRITE_TRIES } } }),
      prisma().write_queue.count({ where: { tries: { gte: MAX_WRITE_TRIES } } }),
      prisma().write_queue.findFirst({ where: { last_error: { not: null } }, orderBy: { id: "desc" }, select: { last_error: true } }),
    ]);
    return { waiting, gaveUp, lastError: last?.last_error ?? null };
  } catch (error) {
    if (isMissingJournal(error)) return { waiting: 0, gaveUp: 0, lastError: null };
    throw error;
  }
}

/** Sync now: the writes that used up their tries get a fresh set, then everything waiting is replayed. */
export async function retryAllWrites(): Promise<ReplayResult> {
  try {
    await prisma().write_queue.updateMany({ where: { tries: { gte: MAX_WRITE_TRIES } }, data: { tries: 0, claimed_at: null } });
  } catch (error) {
    if (!isMissingJournal(error)) throw error;
  }
  return replayWrites();
}
