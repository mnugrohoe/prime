import type { CreateInput, FindOptions, Row, Schema, UpdateInput, Where } from "@mnugrohoe/gsheet-orm";
import type { StoreModel } from "@/lib/data-store";

// An in-memory StoreModel for tests (audit A2, 2026-12-17): the same methods the app calls on the spreadsheets
// and on Supabase, kept in an array, so a test can run a feature's write path (lib/data-store.ts) without either.
// Supports the `where` forms the features use: a value, an operator object (eq, ne, gt, gte, lt, lte, in, notIn,
// contains, startsWith, endsWith) or a function. No formulas: a computed column stays as written.

type Rec = Record<string, unknown>;

function matchesValue(value: unknown, test: unknown): boolean {
  if (test === null || typeof test !== "object" || test instanceof Date || Array.isArray(test)) return value === test;
  const op = test as Rec;
  const cmp = (other: unknown) => (value as number | string) < (other as number | string) ? -1 : (value as number | string) > (other as number | string) ? 1 : 0;
  if ("eq" in op && value !== op.eq) return false;
  if ("ne" in op && value === op.ne) return false;
  if ("gt" in op && !(value != null && cmp(op.gt) > 0)) return false;
  if ("gte" in op && !(value != null && cmp(op.gte) >= 0)) return false;
  if ("lt" in op && !(value != null && cmp(op.lt) < 0)) return false;
  if ("lte" in op && !(value != null && cmp(op.lte) <= 0)) return false;
  if ("in" in op && !(op.in as unknown[]).includes(value)) return false;
  if ("notIn" in op && (op.notIn as unknown[]).includes(value)) return false;
  if ("contains" in op && !String(value ?? "").includes(String(op.contains))) return false;
  if ("startsWith" in op && !String(value ?? "").startsWith(String(op.startsWith))) return false;
  if ("endsWith" in op && !String(value ?? "").endsWith(String(op.endsWith))) return false;
  return true;
}

/** Whether a row passes a gsheet-orm `where`. */
export function matches<R extends Rec>(row: R, where?: Where<R>): boolean {
  if (!where) return true;
  if (typeof where === "function") return where(row);
  return Object.entries(where).every(([key, test]) => test === undefined || matchesValue(row[key], test));
}

/** A store model over `rows` (copied). Ids are given as "m1", "m2"… unless a row brings its own. */
export function memoryModel<S extends Schema>(rows: Row<S>[] = []): StoreModel<S> & { rows: Row<S>[] } {
  const all: Row<S>[] = rows.map((r) => ({ ...r }));
  let next = all.length;
  const newId = () => `m${++next}`;
  const pick = (where?: Where<Row<S>>) => all.filter((r) => matches(r as Rec, where as Where<Rec>));
  const make = (data: CreateInput<S>) => {
    const row = { id: newId(), ...(data as Rec) } as unknown as Row<S>;
    all.push(row);
    return { ...row };
  };
  const patch = (row: Row<S>, data: UpdateInput<S>) => Object.assign(row as Rec, data as Rec);

  return {
    rows: all,
    async findMany(opts: FindOptions<Row<S>> = {}) {
      let found = pick(opts.where);
      if (opts.orderBy) {
        const order = Array.isArray(opts.orderBy) ? opts.orderBy : [opts.orderBy];
        found = [...found].sort((a, b) => {
          for (const { field, dir } of order) {
            const x = (a as Rec)[field] as number | string, y = (b as Rec)[field] as number | string;
            if (x !== y) return (x < y ? -1 : 1) * (dir === "desc" ? -1 : 1);
          }
          return 0;
        });
      }
      const start = opts.offset ?? 0;
      return found.slice(start, opts.limit === undefined ? undefined : start + opts.limit).map((r) => ({ ...r }));
    },
    async findById(id) {
      const row = all.find((r) => r.id === id);
      return row ? { ...row } : null;
    },
    async count(where) {
      return pick(where).length;
    },
    async create(data) {
      return make(data);
    },
    async createMany(items) {
      return items.map(make);
    },
    async update(where, data) {
      return pick(where).map((r) => ({ ...patch(r, data) }) as Row<S>);
    },
    async updateById(id, data) {
      const row = all.find((r) => r.id === id);
      return row ? ({ ...patch(row, data) } as Row<S>) : null;
    },
    async delete(where) {
      const gone = new Set(pick(where));
      for (let i = all.length - 1; i >= 0; i--) if (gone.has(all[i])) all.splice(i, 1);
      return gone.size;
    },
    async deleteById(id) {
      const i = all.findIndex((r) => r.id === id);
      if (i < 0) return false;
      all.splice(i, 1);
      return true;
    },
  };
}
