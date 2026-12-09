// Pure: rows between Prisma and the plain shape the app's code reads and writes (the JSON supabase-js
// returned): a calendar day as `yyyy-MM-dd`, a time as ISO text, Decimal and BigInt as numbers. Values
// going in turn back: a day or a time in text becomes a Date. The column kinds come from
// lib/prisma-fields.ts (`pnpm db:generate`). Filters of lib/data-store.rules.ts become a Prisma `where`.

import type { DbFilter } from "./data-store.rules";
import { prismaFieldMap, prismaNullableMap, type PrismaTable } from "./prisma-fields";
import type { FieldKind } from "./prisma-fields.rules";

type Rec = Record<string, unknown>;

const kindsOf = (table: string): Record<string, FieldKind> => (prismaFieldMap as Record<string, Record<string, FieldKind>>)[table] ?? {};

function plainValue(value: unknown, kind: FieldKind | undefined): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return kind === "day" ? value.toISOString().slice(0, 10) : value.toISOString();
  if (typeof value === "bigint") return Number(value);
  // Prisma.Decimal, without importing the runtime here
  if (kind === "decimal" && typeof value === "object") return Number(String(value));
  return value;
}

/** A row from Prisma in the plain shape. */
export function plainRow<T = Rec>(table: PrismaTable | string, row: Rec): T {
  const kinds = kindsOf(table);
  const out: Rec = {};
  for (const [key, value] of Object.entries(row)) out[key] = plainValue(value, kinds[key]);
  return out as T;
}

export const plainRows = <T = Rec>(table: PrismaTable | string, rows: Rec[]): T[] => rows.map((r) => plainRow<T>(table, r));

/** One value going to Prisma: text days and times become Dates; numbers stay numbers. */
export function dbValue(table: PrismaTable | string, column: string, value: unknown): unknown {
  const kind = kindsOf(table)[column];
  if (value === undefined) return undefined;
  // Prisma takes no bare null for a Json column: left out, it stays empty (null) on a new row
  if (value === null) return kind === "json" ? undefined : null;
  if ((kind === "day" || kind === "time") && typeof value === "string") {
    return new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
  }
  if (kind === "bigint" && typeof value === "number") return BigInt(value);
  return value;
}

/** A row going to Prisma (create or update data). */
export function dbRow(table: PrismaTable | string, row: Rec): Rec {
  const out: Rec = {};
  for (const [key, value] of Object.entries(row)) {
    const converted = dbValue(table, key, value);
    if (converted !== undefined) out[key] = converted;
  }
  return out;
}

const unescapeLike = (text: string) => text.replace(/\\(.)/g, "$1");

/** An `ilike` pattern of whereToFilters as Prisma's contains, startsWith or endsWith (any case). */
function likeWhere(pattern: string): Rec {
  const lead = pattern.startsWith("%");
  const trail = pattern.endsWith("%") && !pattern.endsWith("\\%");
  const core = unescapeLike(pattern.slice(lead ? 1 : 0, trail ? -1 : undefined));
  const op = lead && trail ? "contains" : trail ? "startsWith" : lead ? "endsWith" : "equals";
  return { [op]: core, mode: "insensitive" };
}

/** Filters (all must match) as a Prisma `where`. */
export function filtersToWhere(table: PrismaTable | string, filters: DbFilter[]): Rec {
  const and: Rec[] = [];
  for (const f of filters) {
    const v = (x: unknown) => dbValue(table, f.column, x);
    switch (f.op) {
      case "eq":
        and.push({ [f.column]: { equals: v(f.value) } });
        break;
      case "neq":
        and.push({ [f.column]: { not: v(f.value) } });
        break;
      case "gt":
      case "gte":
      case "lt":
      case "lte":
        and.push({ [f.column]: { [f.op]: v(f.value) } });
        break;
      case "is":
        and.push({ [f.column]: null });
        break;
      case "in":
        and.push({ [f.column]: { in: f.value.map(v) } });
        break;
      case "notIn":
        and.push({ [f.column]: { notIn: f.value.map(v) } });
        break;
      case "ilike":
        and.push({ [f.column]: likeWhere(f.value) });
        break;
    }
  }
  return and.length === 0 ? {} : and.length === 1 ? and[0]! : { AND: and };
}

/**
 * One order as Prisma takes it. Like the supabase-js orders it replaces (`nullsFirst: false`), a column
 * that can be empty puts its nulls last either way; a required column takes the bare direction.
 */
export function orderOf(table: PrismaTable | string, column: string, ascending: boolean): Rec {
  const sort = ascending ? "asc" : "desc";
  return { [column]: prismaNullableMap[table]?.includes(column) ? { sort, nulls: "last" } : sort };
}

/** `app_id, date` (a supabase-js column list) as a Prisma `select`; `*` is every column. */
export function selectOf(columns: string): Record<string, true> | undefined {
  if (columns.trim() === "*") return undefined;
  return Object.fromEntries(columns.split(",").map((c) => [c.trim(), true as const]));
}

/**
 * A write refused by a unique index (Prisma's P2002, or Postgres 23505 from a raw query). With `about`,
 * only when the index or its columns name it (`email` for users_email_key).
 */
export function isUniqueViolation(error: unknown, about?: string): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; meta?: unknown; message?: unknown };
  const message = typeof e.message === "string" ? e.message : "";
  if (e.code !== "P2002" && !/unique constraint|23505/i.test(message)) return false;
  return about === undefined || `${JSON.stringify(e.meta ?? null)} ${message}`.includes(about);
}

/**
 * Whether a failed connect is worth another try: a busy or slow pooler, a dropped network, a cold
 * start. Not a wrong password, user or database: those fail the same way every time. Only the connect
 * is retried (lib/prisma.ts), never a query, so nothing can run twice.
 */
export function isRetryableConnectError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  const message = typeof e.message === "string" ? e.message : "";
  if (["28P01", "28000", "3D000"].includes(code)) return false;
  if (/password authentication failed|tenant or user not found|does not exist/i.test(message)) return false;
  return true;
}
