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
import { supabase } from "./supabase";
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
 * so every server instance follows the switch soon after the first import. A failed read counts as
 * 'sheets': a save then lands in the spreadsheet, and the next sync brings it in.
 */
export async function dataMaster(): Promise<DataMaster> {
  if (master && (master.value === "supabase" || Date.now() - master.at < 30_000)) return master.value;
  const { data, error } = await supabase().from("app_settings").select("value").eq("key", "data_master").maybeSingle();
  const value: DataMaster = !error && data?.value === "supabase" ? "supabase" : "sheets";
  master = { value, at: Date.now() };
  return value;
}

/** After the first import: Supabase is the master from now on. */
export async function becomeSupabaseFirst(): Promise<void> {
  const { error } = await supabase()
    .from("app_settings")
    .upsert({ key: "data_master", value: "supabase", updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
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
    const { error } = await supabase().from("sync_outbox").insert(entries.slice(i, i + 500));
    if (error) throw error;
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

const PAGE = 1000; // Supabase returns at most this many rows per request

// the query builder's types are too deep to name here; filters only call its filter methods
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any;

function applyFilters(query: Query, filters: DbFilter[]): Query {
  let q = query;
  for (const f of filters) {
    if (f.op === "in") q = q.in(f.column, f.value);
    else if (f.op === "notIn") q = q.not(f.column, "in", `(${f.value.map((v) => JSON.stringify(String(v))).join(",")})`);
    else if (f.op === "is") q = q.is(f.column, null);
    else q = q[f.op](f.column, f.value);
  }
  return q;
}

const chunks = <T>(items: T[], size = 200): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

const storage = (error: { message: string }) => new GSheetError("API", `Supabase: ${error.message}`);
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
      let q = applyFilters(supabase().from(this.table).select(columns), filters);
      for (const o of orderBy) q = q.order(o.field === "id" ? "app_id" : o.field, { ascending: o.dir !== "desc", nullsFirst: false });
      q = q.order("app_id", { ascending: true }).range(from, from + size - 1);
      const { data, error } = await q;
      if (error) throw storage(error);
      out.push(...(data as Rec[]));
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
    const { data, error } = await supabase().from(this.table).select("*").eq("app_id", id).maybeSingle();
    if (error) throw storage(error);
    return data ? this.rows([data])[0]! : null;
  }

  async count(where?: Where<Row<S>>): Promise<number> {
    const q = applyFilters(supabase().from(this.table).select("app_id", { count: "exact", head: true }), this.filters(where));
    const { count, error } = await q;
    if (error) throw storage(error);
    return count ?? 0;
  }

  /** Newest first by the partition date, then by id; the cursor is the position. */
  async findPage(opts: FindPageOptions<Row<S>> = {}): Promise<Omit<Page<Row<S>>, "readShards">> {
    const size = opts.pageSize ?? 20;
    const offset = opts.cursor ? Number(opts.cursor) || 0 : 0;
    const ascending = opts.order === "asc";
    let q = applyFilters(supabase().from(this.table).select("*"), this.filters(opts.where));
    if (this.partitionBy) q = q.order(this.partitionBy, { ascending, nullsFirst: false });
    q = q.order("app_id", { ascending }).range(offset, offset + size); // one more row: is there a next page?
    const { data, error } = await q;
    if (error) throw storage(error);
    const rows = this.rows((data as Rec[]).slice(0, size));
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
        const { data, error } = await supabase().from(dataTable(link.table)).select("app_id, name").in("name", names);
        if (error) throw storage(error);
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
      let q = supabase().from(this.table).select("app_id").in(key, values as string[]);
      if (ids.length) q = q.not("app_id", "in", `(${ids.map((id) => JSON.stringify(id)).join(",")})`);
      const { data, error } = await q.limit(1);
      if (error) throw storage(error);
      if (data.length) throw new GSheetError("UNIQUE", `[${this.name}] "${key}" must be unique (duplicate: ${String(values[0])})`);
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
    const { data, error } = await supabase()
      .from(this.table)
      .insert(rows.map((r) => ({ ...toDbRow(r, this.spec), updated_at: now.toISOString() })))
      .select("*");
    if (error) throw storage(error);
    await queueSheetWrites(rows.map((r) => ({ tab: this.name, app_id: r.id as string, op: "save", hint: null })));
    const byId = new Map((data as Rec[]).map((r) => [r.app_id, r]));
    return this.rows(rows.map((r) => byId.get(r.id)!));
  }

  async update(where: Where<Row<S>>, data: UpdateInput<S>): Promise<Row<S>[]> {
    const patch: Rec = Object.fromEntries(Object.entries(data as Rec).filter(([, v]) => v !== undefined));
    try {
      checkValues(patch, this.spec, false);
    } catch (error) {
      throw invalid(this.name, error);
    }
    const columns = this.partitionBy ? `app_id, ${this.partitionBy}` : "app_id";
    const targets = await this.selectAll(this.filters(where), [], columns);
    if (!targets.length) return [];
    await this.fillLinks([patch]);
    if (Object.keys(patch).some((k) => fieldOf(this.spec[k] ?? "string").unique)) {
      await this.checkUnique(targets.map((t) => ({ ...patch, id: t.app_id })));
    }
    const now = new Date().toISOString();
    const updated: Rec[] = [];
    for (const part of chunks(targets.map((t) => t.app_id as string))) {
      const { data: rows, error } = await supabase()
        .from(this.table)
        .update({ ...toDbRow(patch, this.spec), updated_at: now })
        .in("app_id", part)
        .select("*");
      if (error) throw storage(error);
      updated.push(...(rows as Rec[]));
    }
    await queueSheetWrites(
      targets.map((t) => ({ tab: this.name, app_id: t.app_id as string, op: "save", hint: this.hintOf(fromDbRow(t, this.spec)) })),
    );
    return this.rows(updated);
  }

  async updateById(id: string, data: UpdateInput<S>): Promise<Row<S> | null> {
    return (await this.update({ id } as Where<Row<S>>, data))[0] ?? null;
  }

  async delete(where: Where<Row<S>>): Promise<number> {
    const columns = this.partitionBy ? `app_id, ${this.partitionBy}` : "app_id";
    const targets = await this.selectAll(this.filters(where), [], columns);
    for (const part of chunks(targets.map((t) => t.app_id as string))) {
      const { error } = await supabase().from(this.table).delete().in("app_id", part);
      if (error) throw storage(error);
    }
    await queueSheetWrites(
      targets.map((t) => ({ tab: this.name, app_id: t.app_id as string, op: "delete", hint: this.hintOf(fromDbRow(t, this.spec)) })),
    );
    return targets.length;
  }

  async deleteById(id: string): Promise<boolean> {
    return (await this.delete({ id } as Where<Row<S>>)) > 0;
  }
}
