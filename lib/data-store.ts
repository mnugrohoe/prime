import "server-only";
import {
  GSheetError,
  type CreateInput,
  type FindOptions,
  type FindPageOptions,
  type OrderBy,
  type Page,
  type Row,
  type Schema,
  type UpdateInput,
  type Where,
} from "@mnugrohoe/gsheet-orm";
import { newAppId } from "./id";
import { writeThrough } from "./write-queue";
import { prisma } from "./prisma";
import { dbRow, filtersToWhere, orderOf, plainRows, selectOf } from "./prisma-rows";
import {
  checkNewRow,
  checkValues,
  dataTable,
  fieldOf,
  fromDbRow,
  nameLinkFields,
  toDbRow,
  toDbValue,
  whereToFilters,
  type DbFilter,
  type SchemaSpec,
} from "./data-store.rules";

// Supabase first (owner, 2026-12-06; docs/03-ARCHITECTURE.md §5). Each spreadsheet tab has a table
// `data_<tab>` (migration 0015) that the app reads and writes through the same methods as a gsheet-orm
// model, so features do not change. Every write queues the rows in `sync_outbox`, and the queue is copied
// to the spreadsheets once the response is sent (lib/sheet-sync.ts). Until the first import from the
// spreadsheets has run, `data_master` is 'sheets' and lib/db.ts keeps using the spreadsheets directly.

type Rec = Record<string, unknown>;

/** The model methods the app uses: the same on the spreadsheets and on Supabase. */
export interface StoreModel<S extends Schema> {
  findMany(opts?: FindOptions<Row<S>>): Promise<Row<S>[]>;
  findById(id: string, hint?: unknown): Promise<Row<S> | null>;
  count(where?: Where<Row<S>>): Promise<number>;
  create(data: CreateInput<S>): Promise<Row<S>>;
  createMany(items: CreateInput<S>[]): Promise<Row<S>[]>;
  update(where: Where<Row<S>>, data: UpdateInput<S>): Promise<Row<S>[]>;
  updateById(id: string, data: UpdateInput<S>, hint?: unknown): Promise<Row<S> | null>;
  delete(where: Where<Row<S>>): Promise<number>;
  deleteById(id: string, hint?: unknown): Promise<boolean>;
}

/** A model split by a date: newest-first pages too. */
export interface ShardedStoreModel<S extends Schema> extends StoreModel<S> {
  findPage(opts?: FindPageOptions<Row<S>>): Promise<Omit<Page<Row<S>>, "readShards">>;
}

/* ------------------------------ which side is the master ------------------------------ */

export type DataMaster = "sheets" | "supabase";
let master: { value: DataMaster; at: number } | undefined;

/**
 * Where pages read and write. 'supabase' is kept for good once seen; 'sheets' is asked again every 30 s,
 * so every server instance follows the switch soon after the first import. A failed read is tried once
 * more, then fails the call: never a guess. Guessing 'sheets' (before 2026-12-09) put saves made on a
 * cold server into the spreadsheet while the pages read Supabase, so new entries seemed lost until a sync.
 */
export async function dataMaster(): Promise<DataMaster> {
  if (master && (master.value === "supabase" || Date.now() - master.at < 30_000)) return master.value;
  const read = () => prisma().app_settings.findUnique({ where: { key: "data_master" }, select: { value: true } });
  let row: Awaited<ReturnType<typeof read>>;
  try {
    row = await read();
  } catch {
    try {
      row = await read();
    } catch (error) {
      // a value seen before is still the best answer; without one the save fails and can be retried
      if (master) return master.value;
      throw storage(error);
    }
  }
  const value: DataMaster = row?.value === "supabase" ? "supabase" : "sheets";
  master = { value, at: Date.now() };
  return value;
}

/** After the first import: Supabase is the master from now on. */
export async function becomeSupabaseFirst(): Promise<void> {
  const now = new Date();
  await prisma().app_settings.upsert({
    where: { key: "data_master" },
    create: { key: "data_master", value: "supabase", updated_at: now },
    update: { value: "supabase", updated_at: now },
  });
  master = { value: "supabase", at: Date.now() };
}

/* ------------------------------ the queue to the spreadsheets ------------------------------ */

export interface OutboxEntry {
  tab: string;
  app_id?: string | null;
  op: "save" | "delete" | "rename";
  /** The partition date the spreadsheet copy sits under (`yyyy-MM-dd`), null for a new row. */
  hint?: string | null;
  payload?: Rec | null;
}

/** Queues changes for the spreadsheets and copies them once the response is sent (or by the next job). */
export async function queueSheetWrites(entries: OutboxEntry[]): Promise<void> {
  if (!entries.length) return;
  for (let i = 0; i < entries.length; i += 500) {
    await prisma().sync_outbox.createMany({ data: entries.slice(i, i + 500).map((e) => dbRow("sync_outbox", { ...e })) as never });
  }
  try {
    // loaded here, not at the top: the sheet scripts load this file outside Next.js
    const { after } = await import("next/server");
    if (!(await import("./api-context")).onceAfterResponse("outbox")) return;
    after(async () => (await import("./sheet-sync")).drainOutbox());
  } catch {
    // outside a request (a script): the next save or the midnight job copies them
  }
}

/* ------------------------------ queries ------------------------------ */

const PAGE = 1000; // rows per read, so a large table never comes back in one answer

/** The Prisma methods the data store calls on a `data_<tab>` model, whatever the tab. */
interface TableDelegate {
  findMany(args: Rec): Promise<Rec[]>;
  findUnique(args: Rec): Promise<Rec | null>;
  findFirst(args: Rec): Promise<Rec | null>;
  count(args: Rec): Promise<number>;
  createManyAndReturn(args: Rec): Promise<Rec[]>;
  updateManyAndReturn(args: Rec): Promise<Rec[]>;
  deleteMany(args: Rec): Promise<{ count: number }>;
}

/** The Prisma model of a table named at run time (`data_transaction`). */
const tableOf = (table: string): TableDelegate => (prisma() as unknown as Record<string, TableDelegate>)[table]!;

const storage = (error: unknown) => new GSheetError("API", `Database: ${error instanceof Error ? error.message.split("\n").at(-1) : String(error)}`);

/** A database call, its failure as the API error the models throw. */
async function run<T>(call: Promise<T>): Promise<T> {
  try {
    return await call;
  } catch (error) {
    throw storage(error);
  }
}
const invalid = (name: string, error: unknown) =>
  new GSheetError("VALIDATION", `[${name}] ${error instanceof Error ? error.message : String(error)}`);

/** A spreadsheet tab's rows in Supabase, with the methods of a gsheet-orm model. */
export class SupabaseModel<S extends Schema> implements ShardedStoreModel<S> {
  readonly name: string;
  readonly partitionBy: string | undefined;
  private readonly table: string;
  private readonly spec: SchemaSpec;

  // plain fields, no parameter properties: the sheet scripts run this file with Node's type stripping
  constructor(name: string, schema: S, partitionBy?: string) {
    this.name = name;
    this.partitionBy = partitionBy;
    this.table = dataTable(name);
    this.spec = schema as unknown as SchemaSpec;
  }

  private rows(raw: Rec[]): Row<S>[] {
    return raw.map((r) => fromDbRow(r, this.spec) as Row<S>);
  }

  /** Every matching table row, read 1 000 at a time. */
  /** Every matching row, a page at a time; with `upTo`, only that many (the latest few need not read the table). */
  private async selectAll(filters: DbFilter[], orderBy: OrderBy<Rec>[] = [], columns = "*", upTo?: number): Promise<Rec[]> {
    const out: Rec[] = [];
    for (let from = 0; upTo === undefined || from < upTo; from += PAGE) {
      const size = upTo === undefined ? PAGE : Math.min(PAGE, upTo - from);
      const data = await run(
        tableOf(this.table).findMany({
          where: filtersToWhere(this.table, filters),
          select: selectOf(columns),
          orderBy: [...orderBy.map((o) => orderOf(this.table, o.field === "id" ? "app_id" : String(o.field), o.dir !== "desc")), { app_id: "asc" }],
          skip: from,
          take: size,
        }),
      );
      out.push(...plainRows(this.table, data));
      if (data.length < size) return out;
    }
    return out;
  }

  private filters(where: Where<Row<S>> | undefined): DbFilter[] {
    if (typeof where === "function") throw new GSheetError("VALIDATION", `[${this.name}] a where predicate is not supported`);
    return whereToFilters(where as Rec | undefined, this.spec);
  }

  async findMany(opts: FindOptions<Row<S>> = {}): Promise<Row<S>[]> {
    const order = (opts.orderBy ? [opts.orderBy].flat() : []) as OrderBy<Rec>[];
    const upTo = opts.limit === undefined ? undefined : (opts.offset ?? 0) + opts.limit;
    const all = this.rows(await this.selectAll(this.filters(opts.where), order, "*", upTo));
    const start = opts.offset ?? 0;
    return all.slice(start, opts.limit !== undefined ? start + opts.limit : undefined);
  }

  async findById(id: string): Promise<Row<S> | null> {
    const data = await run(tableOf(this.table).findUnique({ where: { app_id: id } }));
    return data ? this.rows(plainRows(this.table, [data]))[0]! : null;
  }

  async count(where?: Where<Row<S>>): Promise<number> {
    return run(tableOf(this.table).count({ where: filtersToWhere(this.table, this.filters(where)) }));
  }

  /** Newest first by the partition date, then by id; the cursor is the position. */
  async findPage(opts: FindPageOptions<Row<S>> = {}): Promise<Omit<Page<Row<S>>, "readShards">> {
    const size = opts.pageSize ?? 20;
    const offset = opts.cursor ? Number(opts.cursor) || 0 : 0;
    const ascending = opts.order === "asc";
    const orderBy = [...(this.partitionBy ? [orderOf(this.table, this.partitionBy, ascending)] : []), orderOf(this.table, "app_id", ascending)];
    // one more row: is there a next page?
    const data = plainRows(
      this.table,
      await run(tableOf(this.table).findMany({ where: filtersToWhere(this.table, this.filters(opts.where)), orderBy, skip: offset, take: size + 1 })),
    );
    const rows = this.rows(data.slice(0, size));
    const hasMore = data.length > size;
    return { rows, cursor: hasMore ? String(offset + size) : null, hasMore };
  }

  /* ------------------------------ writes ------------------------------ */

  /** The `<link>_app_id` of every name a row sets, looked up like the sheet's formula does. */
  private async fillLinks(rows: Rec[]): Promise<void> {
    for (const link of nameLinkFields(this.spec)) {
      const names = [...new Set(rows.map((r) => r[link.field]).filter((v): v is string => typeof v === "string" && v !== ""))];
      const ids = new Map<string, string>();
      if (names.length) {
        const data = await run(tableOf(dataTable(link.table)).findMany({ where: { name: { in: names } }, select: { app_id: true, name: true } }));
        for (const r of data as { app_id: string; name: string }[]) if (!ids.has(r.name)) ids.set(r.name, r.app_id);
      }
      for (const r of rows) {
        if (!(link.field in r)) continue;
        const name = r[link.field];
        r[link.idField] = typeof name === "string" && name !== "" ? (ids.get(name) ?? null) : null;
      }
    }
  }

  /** `unique` fields stay unique, inside the batch and against the table. */
  private async checkUnique(rows: Rec[]): Promise<void> {
    for (const [key, raw] of Object.entries(this.spec)) {
      if (!fieldOf(raw).unique) continue;
      const values = rows.map((r) => r[key]).filter((v) => v !== undefined && v !== null && v !== "");
      if (!values.length) continue;
      if (new Set(values.map(String)).size < values.length) throw new GSheetError("UNIQUE", `[${this.name}] "${key}" must be unique`);
      const ids = rows.map((r) => r.id).filter(Boolean) as string[];
      const clash = await run(
        tableOf(this.table).findFirst({
          where: { [key]: { in: values.map((v) => dbRow(this.table, { [key]: v })[key]) }, ...(ids.length ? { app_id: { notIn: ids } } : {}) },
          select: { app_id: true },
        }),
      );
      if (clash) throw new GSheetError("UNIQUE", `[${this.name}] "${key}" must be unique (duplicate: ${String(values[0])})`);
    }
  }

  private hintOf(row: Rec): string | null {
    if (!this.partitionBy) return null;
    const value = toDbValue(row[this.partitionBy], fieldOf(this.spec[this.partitionBy]!));
    return typeof value === "string" ? value.slice(0, 10) : null;
  }

  async create(data: CreateInput<S>): Promise<Row<S>> {
    return (await this.createMany([data]))[0]!;
  }

  async createMany(items: CreateInput<S>[]): Promise<Row<S>[]> {
    if (!items.length) return [];
    const now = new Date();
    const rows = items.map((item) => {
      let row: Rec;
      try {
        row = checkNewRow(item as Rec, this.spec);
      } catch (error) {
        throw invalid(this.name, error);
      }
      row.id = (item as Rec).id ?? newAppId();
      row.updated_at = now;
      return row;
    });
    await this.fillLinks(rows);
    await this.checkUnique(rows);
    const planned: Rec[] = rows.map((r) => ({ ...toDbRow(r, this.spec), updated_at: now.toISOString() }));
    // journaled, applied and queued for the spreadsheets at once (lib/write-queue.ts); null: waits for a replay
    const written = await run(writeThrough(this.name, { op: "create", rows: planned }));
    const byId = new Map((written ?? []).map((r) => [r.app_id, r]));
    return this.rows(planned.map((r) => byId.get(r.app_id) ?? r));
  }

  async update(where: Where<Row<S>>, data: UpdateInput<S>): Promise<Row<S>[]> {
    const patch: Rec = Object.fromEntries(Object.entries(data as Rec).filter(([, v]) => v !== undefined));
    try {
      checkValues(patch, this.spec, false);
    } catch (error) {
      throw invalid(this.name, error);
    }
    // whole rows: when the write has to wait for a replay, the answer is built from them
    const targets = await this.selectAll(this.filters(where));
    if (!targets.length) return [];
    await this.fillLinks([patch]);
    if (Object.keys(patch).some((k) => fieldOf(this.spec[k] ?? "string").unique)) {
      await this.checkUnique(targets.map((t) => ({ ...patch, id: t.app_id })));
    }
    const planned = { ...toDbRow(patch, this.spec), updated_at: new Date().toISOString() };
    const ids = targets.map((t) => t.app_id as string);
    const hints = Object.fromEntries(targets.map((t) => [t.app_id as string, this.hintOf(fromDbRow(t, this.spec))]));
    const written = await run(writeThrough(this.name, { op: "update", ids, patch: planned, hints }));
    return this.rows(written ?? targets.map((t) => ({ ...t, ...planned })));
  }

  async updateById(id: string, data: UpdateInput<S>): Promise<Row<S> | null> {
    return (await this.update({ id } as Where<Row<S>>, data))[0] ?? null;
  }

  /**
   * Rows that each get their own change, in one go: one read of them, one link lookup, one journal entry
   * and one transaction (was all of that per row, through updateById). A row that is gone is left out.
   */
  async updateEach(items: { id: string; data: UpdateInput<S> }[]): Promise<Row<S>[]> {
    if (!items.length) return [];
    const patches = items.map(({ id, data }) => {
      const patch: Rec = Object.fromEntries(Object.entries(data as Rec).filter(([, v]) => v !== undefined));
      try {
        checkValues(patch, this.spec, false);
      } catch (error) {
        throw invalid(this.name, error);
      }
      return { id, patch };
    });
    const targets = new Map((await this.selectAll([{ column: "app_id", op: "in", value: patches.map((p) => p.id) }])).map((t) => [t.app_id as string, t]));
    const found = patches.filter((p) => targets.has(p.id));
    if (!found.length) return [];
    await this.fillLinks(found.map((p) => p.patch));
    const unique = found.filter((p) => Object.keys(p.patch).some((k) => fieldOf(this.spec[k] ?? "string").unique));
    if (unique.length) await this.checkUnique(unique.map((p) => ({ ...p.patch, id: p.id })));
    const stamp = new Date().toISOString();
    const planned = found.map((p) => ({
      id: p.id,
      patch: { ...toDbRow(p.patch, this.spec), updated_at: stamp },
      hint: this.hintOf(fromDbRow(targets.get(p.id)!, this.spec)),
    }));
    const written = await run(writeThrough(this.name, { op: "updateEach", items: planned }));
    return this.rows(written ?? planned.map((p) => ({ ...targets.get(p.id)!, ...p.patch })));
  }

  async delete(where: Where<Row<S>>): Promise<number> {
    const columns = this.partitionBy ? `app_id, ${this.partitionBy}` : "app_id";
    const targets = await this.selectAll(this.filters(where), [], columns);
    if (!targets.length) return 0;
    const ids = targets.map((t) => t.app_id as string);
    const hints = Object.fromEntries(targets.map((t) => [t.app_id as string, this.hintOf(fromDbRow(t, this.spec))]));
    await run(writeThrough(this.name, { op: "delete", ids, hints }));
    return targets.length;
  }

  async deleteById(id: string): Promise<boolean> {
    return (await this.delete({ id } as Where<Row<S>>)) > 0;
  }
}

/**
 * Many rows, each with its own change. On Supabase one write (SupabaseModel.updateEach); on the
 * spreadsheets, before the first import, one update per row as before.
 */
export async function updateEach<S extends Schema>(model: StoreModel<S>, items: { id: string; data: UpdateInput<S>; hint?: unknown }[]): Promise<void> {
  if (model instanceof SupabaseModel) {
    await model.updateEach(items);
    return;
  }
  for (const item of items) await model.updateById(item.id, item.data, item.hint);
}
