import "server-only";
import type { GSheetDB, Model, ShardedModel } from "@mnugrohoe/gsheet-orm";
import { recordLog } from "./app-log";
import { buildFromSpec, currentSheetsClient, modelRegistry, renameInSheets, type ModelSpec } from "./db";
import { dataTable, editableFields, fromDbRow, isSheetComputed, fieldOf, toDbRow, type SchemaSpec } from "./data-store.rules";
import { queueSheetWrites } from "./data-store";
import { decide, dropsLookSafe, halves, renamePending, sheetHash, worthSplitting, type DbSide } from "./sheet-sync.rules";
import { copyListsToYearFiles } from "./sheet-lists";
import { nameLinks } from "./sheet-formulas";
import { prisma } from "./prisma";
import { plainRows } from "./prisma-rows";
import { upsertRows } from "./prisma-sql";
import { authorStatement, sheetAuthor } from "./change-author";

// Keeps the spreadsheets in step with Supabase (owner, 2026-12-06; docs/03-ARCHITECTURE.md §5).
// - Push (`drainOutbox`): the queued changes are written to the spreadsheets seconds after a save, one
//   batch per tab (gsheet-orm `saveMany`). A failure stays queued and is tried again by the next save or
//   the midnight job; after a match each row records `synced_at` and `sheet_hash`.
// - Pull (`pullTab`): the spreadsheet is read and compared row by row; hand edits come in, and when both
//   sides changed the newer wins (lib/sheet-sync.rules.ts `decide`).
// - Import (`importTab`): the first run copies each spreadsheet tab into Supabase as it is.

type Rec = Record<string, unknown>;
type SheetModel = Model | ShardedModel;

/** One spec per tab: a module loaded twice (dev reload) registers its model again. */
export function syncSpecs(): ModelSpec[] {
  return [...new Map(modelRegistry.map((s) => [s.name, s])).values()];
}

/** Models built ahead for a group of tabs, so their rows could go out in one request (`prefetchSheets`). */
const ahead = new Map<string, ReturnType<typeof buildFromSpec>>();

/**
 * Reads the rows of many tabs in one request per spreadsheet (gsheet-orm `readMany`); the next `pullTab` of each takes its
 * rows from there instead of asking Google again (owner 2026-12-18: the sync was the main spender of the read quota). A group
 * stays small so the rows are still fresh when their tab is reached; a failed prefetch is not an error, each tab then reads for itself.
 */
export async function prefetchSheets(specs: ModelSpec[]): Promise<void> {
  try {
    const client = await currentSheetsClient();
    const models = specs.map((spec) => {
      const model = buildFromSpec(client, spec, false);
      ahead.set(spec.name, model);
      return model;
    });
    await client.readMany(models, { maxAgeMs: 120_000 });
  } catch (error) {
    ahead.clear();
    await recordLog("sheets.sync", `prefetch: ${reason(error)}`.slice(0, 1500)).catch(() => undefined);
  }
}

const specOf = (tab: string) => syncSpecs().find((s) => s.name === tab);

const reason = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

/** The Prisma model of a `data_<tab>` table, named at run time. */
interface DataTable {
  findMany(args: object): Promise<Rec[]>;
  deleteMany(args: object): Promise<unknown>;
}
const dataModel = (table: string) => (prisma() as unknown as Record<string, DataTable>)[table]!;

async function allDbRows(table: string): Promise<Rec[]> {
  const out: Rec[] = [];
  for (let from = 0; ; from += 1000) {
    const data = plainRows(table, await dataModel(table).findMany({ orderBy: { app_id: "asc" }, skip: from, take: 1000 }));
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** The spreadsheet values of a data row, as a model row (`id`, Dates). */
const modelRowOf = (row: Rec, spec: ModelSpec) => fromDbRow(row, spec.schema as SchemaSpec);

/** What `saveMany` writes: the id, what a person can type, and `updated_at` as Supabase has it. */
function sheetInput(row: Rec, schema: SchemaSpec): Rec {
  const input: Rec = { id: row.id };
  for (const key of editableFields(schema)) input[key] = row[key];
  input.updated_at = row.updated_at ?? new Date();
  return input;
}

async function markSynced(table: string, rows: { app_id: string; synced_at: string; sheet_hash: string }[]) {
  for (let i = 0; i < rows.length; i += 500) {
    await prisma().$queryRaw`select public.sync_mark(${table}, ${JSON.stringify(rows.slice(i, i + 500))}::jsonb)`;
  }
}

/* ------------------------------ push ------------------------------ */

interface Claimed {
  id: number;
  tab: string;
  app_id: string | null;
  op: "save" | "delete" | "rename";
  hint: string | null;
  payload: { from?: string; to?: string } | null;
}

export interface DrainResult {
  written: { tab: string; saved: number; deleted: number; renamed: number }[];
  failed: { tab: string; ids: string[]; reason: string }[];
}

/** Writes one tab's queued rows: saves as Supabase has them now, deletes for rows that are gone. */
async function pushTab(client: GSheetDB, spec: ModelSpec, entries: Claimed[]): Promise<{ saved: number; deleted: number }> {
  const schema = spec.schema as SchemaSpec;
  const table = dataTable(spec.name);
  // the first entry knows where the spreadsheet copy sits (null: a new row, in no spreadsheet yet)
  const hints = new Map<string, string | null>();
  for (const e of entries) if (e.app_id && !hints.has(e.app_id)) hints.set(e.app_id, e.hint);
  const ids = [...hints.keys()];
  const rows = new Map<string, Rec>();
  for (let i = 0; i < ids.length; i += 200) {
    const data = plainRows(table, await dataModel(table).findMany({ where: { app_id: { in: ids.slice(i, i + 200) } } }));
    for (const r of data) rows.set(r.app_id as string, r);
  }

  const model = buildFromSpec(client, spec, false) as SheetModel;
  const saves = ids.filter((id) => rows.has(id)).map((id) => modelRowOf(rows.get(id)!, spec));
  if (saves.length) {
    const inputs = saves.map((r) => sheetInput(r, schema));
    if (spec.partitionBy) {
      const previous = Object.fromEntries(saves.map((r) => [r.id as string, hints.get(r.id as string) ?? null]));
      await (model as ShardedModel).saveMany(inputs as never[], { previous });
    } else {
      await (model as Model).saveMany(inputs as never[]);
    }
    await markSynced(
      table,
      saves.map((r) => ({
        app_id: r.id as string,
        synced_at: ((r.updated_at as Date | null) ?? new Date()).toISOString(),
        sheet_hash: sheetHash(r, schema),
      })),
    );
  }

  const gone = ids.filter((id) => !rows.has(id));
  // one delete for every row that is gone, also across the year spreadsheets (was one per row)
  if (gone.length) await (model as Model).delete({ id: { in: gone } } as never);
  return { saved: saves.length, deleted: gone.length };
}

/** Lists first (their names feed the formulas of the rows that pick them), renames next, the rest after. */
function pushOrder(tabs: string[]): string[] {
  const lists = Object.keys(nameLinks);
  return [...tabs].sort((a, b) => Number(!lists.includes(a)) - Number(!lists.includes(b)) || Number(a === "transaction") - Number(b === "transaction"));
}

async function drainBatch(limit: number): Promise<{ claimed: number; result: DrainResult }> {
  const result: DrainResult = { written: [], failed: [] };
  const claimed = plainRows<Claimed>("sync_outbox", await prisma().$queryRaw<Rec[]>`select * from public.sync_claim(${limit}::integer)`);
  if (!claimed.length) return { claimed: 0, result };

  const client = await currentSheetsClient();
  const done: number[] = [];
  const fail = async (entries: Claimed[], why: string) => {
    result.failed.push({ tab: entries[0]!.tab, ids: entries.map((e) => e.app_id ?? "").filter(Boolean), reason: why });
    const ids = entries.map((e) => e.id);
    // tries goes up by one for each, in one statement; the claim is let go so the next run picks them up again
    await prisma().sync_outbox.updateMany({
      where: { id: { in: ids.map((id) => BigInt(id)) } },
      data: { claimed_at: null, tries: { increment: 1 }, last_error: why.slice(0, 500) },
    });
    return ids;
  };

  const rows = claimed.filter((e) => e.op !== "rename");
  const renames = claimed.filter((e) => e.op === "rename");
  const byTab = new Map<string, Claimed[]>();
  for (const e of rows) {
    const list = byTab.get(e.tab);
    if (list) list.push(e);
    else byTab.set(e.tab, [e]);
  }
  let listsPushed = false;

  const pushGroup = async (tab: string, entries: Claimed[]) => {
    const spec = specOf(tab);
    if (!spec) return fail(entries, `no model for tab "${tab}"`);
    try {
      const out = await pushTab(client, spec, entries);
      result.written.push({ tab, ...out, renamed: 0 });
      done.push(...entries.map((e) => e.id));
      if (tab in nameLinks) listsPushed = true;
    } catch (error) {
      // one bad row must not hold back the rest of the tab: the batch is tried in halves, down to the row
      // at fault. Not when every row would fail alike (quota, outage, a missing column): that waits.
      const ids = [...new Set(entries.map((e) => e.app_id))];
      if (ids.length <= 1 || !worthSplitting(error)) return fail(entries, reason(error));
      for (const half of halves(ids)) await pushGroup(tab, entries.filter((e) => half.includes(e.app_id)));
    }
  };

  const ordered = pushOrder([...byTab.keys()]);
  const listTabs = ordered.filter((t) => t in nameLinks);
  for (const tab of listTabs) await pushGroup(tab, byTab.get(tab)!);
  for (const e of renames) {
    try {
      await renameInSheets(client, e.tab, e.payload?.from ?? "", e.payload?.to ?? "");
      result.written.push({ tab: e.tab, saved: 0, deleted: 0, renamed: 1 });
      done.push(e.id);
    } catch (error) {
      await fail([e], reason(error));
    }
  }
  for (const tab of ordered.filter((t) => !(t in nameLinks))) await pushGroup(tab, byTab.get(tab)!);

  for (let i = 0; i < done.length; i += 500) {
    await prisma().sync_outbox.deleteMany({ where: { id: { in: done.slice(i, i + 500).map((id) => BigInt(id)) } } });
  }
  if (listsPushed) {
    // the older year spreadsheets get the new lists too (lib/sheet-lists.ts)
    const copy = await copyListsToYearFiles().catch((e) => ({ failed: [{ table: "*", spreadsheetId: "*", reason: reason(e) }] }));
    for (const f of copy.failed) await recordLog("sheets.lists", `${f.table} → ${f.spreadsheetId}: ${f.reason}`);
  }
  return { claimed: claimed.length, result };
}

let running: Promise<DrainResult> | null = null;
let again = false;

/**
 * Copies every queued change to the spreadsheets. One run per server instance at a time: a call during a
 * run makes it go round once more. Never throws: failures stay queued and are logged.
 */
export function drainOutbox(): Promise<DrainResult> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const total: DrainResult = { written: [], failed: [] };
    try {
      do {
        again = false;
        for (let round = 0; round < 20; round++) {
          const { claimed, result } = await drainBatch(200);
          total.written.push(...result.written);
          total.failed.push(...result.failed);
          if (claimed < 200) break;
        }
      } while (again);
    } catch (error) {
      total.failed.push({ tab: "*", ids: [], reason: reason(error) });
    }
    for (const f of total.failed) await recordLog("sheets.sync", `${f.tab}: ${f.reason}`.slice(0, 1500));
    return total;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** How many changes wait for the spreadsheets, and the last error among them. */
export async function outboxState(): Promise<{ waiting: number; lastError: string | null }> {
  const count = await prisma().sync_outbox.count();
  const last = await prisma().sync_outbox.findFirst({ where: { last_error: { not: null } }, orderBy: { id: "desc" }, select: { last_error: true } });
  return { waiting: count, lastError: last?.last_error ?? null };
}

/* ------------------------------ pull ------------------------------ */

export interface TabPull {
  tab: string;
  pulled: number;
  pushed: number;
  dropped: number;
  /** Rows deleted by hand that were kept, because the spreadsheet looked wrong (`dropsLookSafe`). */
  dropsSkipped: number;
  conflicts: { appId: string; winner: "spreadsheet" | "app" }[];
}

/** Values the sheet works out (readable ids, sums): copied in as they are, never part of a conflict. */
function computedOf(row: Rec, schema: SchemaSpec): Rec {
  return Object.fromEntries(Object.entries(schema).filter(([, d]) => isSheetComputed(fieldOf(d))).map(([k]) => [k, row[k]]));
}

/** Compares one tab with its spreadsheet and settles every difference (`decide`). */
export async function pullTab(spec: ModelSpec): Promise<TabPull> {
  const schema = spec.schema as SchemaSpec;
  const table = dataTable(spec.name);
  const client = await currentSheetsClient();
  // fresh, and a row typed by hand gets its app_id here (healIds)
  const model = ahead.get(spec.name) ?? buildFromSpec(client, spec, false);
  ahead.delete(spec.name);
  const sheetRows = (await model.findMany({ fresh: true })) as Rec[];
  const dbRows = await allDbRows(table);
  const queued = await prisma().sync_outbox.findMany({ where: { tab: spec.name }, select: { app_id: true } });
  const renames = await prisma().sync_outbox.findMany({ where: { op: "rename" }, select: { tab: true } });
  if (renamePending(spec.name, (renames as { tab: string }[]).map((r) => r.tab), nameLinks))
    return { tab: spec.name, pulled: 0, pushed: 0, dropped: 0, dropsSkipped: 0, conflicts: [] };
  const waiting = new Set((queued as { app_id: string | null }[]).map((q) => q.app_id));

  const sheetById = new Map(sheetRows.filter((r) => r.id).map((r) => [r.id as string, r]));
  const dbById = new Map(dbRows.map((r) => [r.app_id as string, r]));
  const now = new Date();
  const out: TabPull = { tab: spec.name, pulled: 0, pushed: 0, dropped: 0, dropsSkipped: 0, conflicts: [] };
  const upserts: Rec[] = [];
  const pushes: string[] = [];
  const drops: string[] = [];
  const marks: { app_id: string; synced_at: string; sheet_hash: string }[] = [];

  for (const id of new Set([...sheetById.keys(), ...dbById.keys()])) {
    const raw = dbById.get(id);
    const sheet = sheetById.get(id);
    const own = raw ? modelRowOf(raw, spec) : null;
    const db: DbSide | null =
      raw && own
        ? {
            updatedAt: (own.updated_at as Date | null) ?? null,
            syncedAt: raw.synced_at ? new Date(raw.synced_at as string) : null,
            sheetHash: (raw.sheet_hash as string | null) ?? null,
            ownHash: sheetHash(own, schema),
          }
        : null;
    const sheetHashNow = sheet ? sheetHash(sheet, schema) : "";
    const action = decide(db, sheet ? { hash: sheetHashNow, updatedAt: (sheet.updated_at as Date | null) ?? null } : null, waiting.has(id));
    switch (action.do) {
      case "pull": {
        // the spreadsheet row as it is; it counts as changed now, and matches from now on
        const stamp = now.toISOString();
        upserts.push({ ...toDbRow(sheet!, schema), updated_at: stamp, synced_at: stamp, sheet_hash: sheetHashNow });
        out.pulled++;
        if (action.conflict) out.conflicts.push({ appId: id, winner: "spreadsheet" });
        break;
      }
      case "push":
        pushes.push(id);
        if (action.conflict) out.conflicts.push({ appId: id, winner: "app" });
        break;
      case "drop":
        drops.push(id);
        break;
      case "none": {
        if (!raw || !sheet) break;
        // the sheet's own columns (readable ids, sums) come in without counting as a change
        const computed = toDbRow({ id, ...computedOf(sheet, schema) }, schema);
        const stale = Object.entries(computed).some(([k, v]) => k !== "app_id" && JSON.stringify(v) !== JSON.stringify(raw[k] ?? null));
        if (stale) upserts.push({ ...raw, ...computed });
        if (raw.sheet_hash !== sheetHashNow || !raw.synced_at) {
          marks.push({ app_id: id, synced_at: ((own!.updated_at as Date | null) ?? now).toISOString(), sheet_hash: sheetHashNow });
        }
        break;
      }
    }
  }

  for (let i = 0; i < upserts.length; i += 500) {
    await upsertRows(table, upserts.slice(i, i + 500), sheetAuthor);
  }
  await markSynced(table, marks);
  if (pushes.length) {
    await queueSheetWrites(
      pushes.map((id) => {
        const row = modelRowOf(dbById.get(id)!, spec);
        const hint = spec.partitionBy && row[spec.partitionBy] instanceof Date ? (row[spec.partitionBy] as Date).toISOString().slice(0, 10) : null;
        // a row missing from the spreadsheet is new there
        return { tab: spec.name, app_id: id, op: "save" as const, hint: sheetById.has(id) ? hint : null };
      }),
    );
    out.pushed = pushes.length;
  }
  if (drops.length && dropsLookSafe(drops.length, dbRows.length)) {
    for (let i = 0; i < drops.length; i += 200) {
      const db = prisma();
      const model = (db as unknown as Record<string, { deleteMany(args: object): ReturnType<typeof authorStatement> }>)[table]!;
      await db.$transaction([authorStatement(db, sheetAuthor), model.deleteMany({ where: { app_id: { in: drops.slice(i, i + 200) } } })]);
    }
    out.dropped = drops.length;
  } else {
    out.dropsSkipped = drops.length;
  }
  return out;
}

/* ------------------------------ first import ------------------------------ */

/** Replaces a tab's table with its spreadsheet rows, each marked as matching. One transaction per tab. */
export async function importTab(spec: ModelSpec): Promise<{ tab: string; rows: number }> {
  const schema = spec.schema as SchemaSpec;
  const client = await currentSheetsClient();
  const rows = (await buildFromSpec(client, spec, false).findMany({ fresh: true })) as Rec[];
  const now = new Date().toISOString();
  const payload = rows
    .filter((r) => r.id)
    .map((r) => {
      const stamp = r.updated_at instanceof Date && !Number.isNaN(r.updated_at.getTime()) ? r.updated_at.toISOString() : now;
      return { ...toDbRow(r, schema), updated_at: stamp, synced_at: stamp, sheet_hash: sheetHash(r, schema) };
    });
  const [{ data }] = await prisma().$queryRaw<{ data: number }[]>`
    select public.data_replace(${dataTable(spec.name)}, ${JSON.stringify(payload)}::jsonb) as data`;
  return { tab: spec.name, rows: Number(data) };
}
