// The Supabase data tables (`data_<tab>`, migration 0015) seen as gsheet-orm models (lib/data-store.ts).
// Pure: the row shapes both ways, and a `where` turned into filters. docs/03-ARCHITECTURE.md §5.

export interface FieldSpec {
  type: string;
  required?: boolean;
  unique?: boolean;
  enum?: readonly unknown[];
  default?: unknown;
  computed?: boolean;
  formula?: string;
  auto?: string;
  dropdownFrom?: { table: string; column: string };
}

export type SchemaSpec = Record<string, FieldSpec | string>;

export const fieldOf = (def: FieldSpec | string): FieldSpec => (typeof def === "string" ? { type: def } : def);

/** `data_<tab>`: the table that holds a spreadsheet tab's rows. */
export const dataTable = (tab: string) => `data_${tab}`;

/** Fields the sheet works out itself (formulas, computed): the app never writes them to a spreadsheet. */
export const isSheetComputed = (def: FieldSpec) => Boolean(def.computed || def.formula);

/** The fields a person can type in the spreadsheet, in schema order; `updated_at` is not one of them. */
export function editableFields(schema: SchemaSpec): string[] {
  return Object.entries(schema)
    .filter(([key, def]) => key !== "updated_at" && !isSheetComputed(fieldOf(def)))
    .map(([key]) => key);
}

const isMidnightUtc = (d: Date) =>
  d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;

/** A value as the table stores it: calendar dates as `yyyy-MM-dd`, other times ISO, empty text null. */
export function toDbValue(value: unknown, def: FieldSpec | undefined): unknown {
  if (value === undefined || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return def?.type === "date" && !def.auto && isMidnightUtc(value) ? value.toISOString().slice(0, 10) : value.toISOString();
  }
  return value;
}

/** A model row (`id`, Dates) as a table row (`app_id`, days as text). Keys outside the schema are dropped. */
export function toDbRow(row: Record<string, unknown>, schema: SchemaSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "id") out.app_id = value;
    else if (key in schema) out[key] = toDbValue(value, fieldOf(schema[key]!));
  }
  return out;
}

/** A table row as gsheet-orm returns it: `id`, Dates at 00:00 UTC for days, numbers as numbers, null for empty. */
export function fromDbRow(row: Record<string, unknown>, schema: SchemaSpec): Record<string, unknown> {
  const out: Record<string, unknown> = { id: row.app_id };
  for (const [key, raw] of Object.entries(schema)) {
    const def = fieldOf(raw);
    const value = row[key];
    if (value === null || value === undefined || value === "") out[key] = null;
    else if (def.type === "date") out[key] = new Date(String(value).length === 10 ? `${value}T00:00:00.000Z` : String(value));
    else if (def.type === "number") out[key] = Number(value);
    else out[key] = value;
  }
  return out;
}

/** One filter for the Supabase query builder. */
export type DbFilter =
  | { op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte"; column: string; value: unknown }
  | { op: "is"; column: string; value: null }
  | { op: "in" | "notIn"; column: string; value: unknown[] }
  | { op: "ilike"; column: string; value: string };

const likeEscape = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * A gsheet-orm `where` object as filters (all must match). Predicates are not supported: the app passes
 * objects only. `id` is the `app_id` column.
 */
export function whereToFilters(where: Record<string, unknown> | undefined, schema: SchemaSpec): DbFilter[] {
  if (!where) return [];
  if (typeof where === "function") throw new Error("data store: a where predicate is not supported");
  const filters: DbFilter[] = [];
  for (const [key, cond] of Object.entries(where)) {
    if (key !== "id" && !(key in schema)) throw new Error(`data store: unknown field "${key}"`);
    const column = key === "id" ? "app_id" : key;
    const def = key === "id" ? undefined : fieldOf(schema[key]!);
    const value = (v: unknown) => toDbValue(v, def);
    if (cond === null) {
      filters.push({ op: "is", column, value: null });
      continue;
    }
    if (typeof cond !== "object" || cond instanceof Date || Array.isArray(cond)) {
      filters.push({ op: "eq", column, value: value(cond) });
      continue;
    }
    for (const [op, arg] of Object.entries(cond as Record<string, unknown>)) {
      switch (op) {
        case "eq":
          filters.push(arg === null ? { op: "is", column, value: null } : { op: "eq", column, value: value(arg) });
          break;
        case "ne":
          filters.push({ op: "neq", column, value: value(arg) });
          break;
        case "gt":
        case "gte":
        case "lt":
        case "lte":
          filters.push({ op, column, value: value(arg) });
          break;
        case "in":
          filters.push({ op: "in", column, value: (arg as unknown[]).map(value) });
          break;
        case "notIn":
          filters.push({ op: "notIn", column, value: (arg as unknown[]).map(value) });
          break;
        case "contains":
          filters.push({ op: "ilike", column, value: `%${likeEscape(String(arg))}%` });
          break;
        case "startsWith":
          filters.push({ op: "ilike", column, value: `${likeEscape(String(arg))}%` });
          break;
        case "endsWith":
          filters.push({ op: "ilike", column, value: `%${likeEscape(String(arg))}` });
          break;
        default:
          throw new Error(`data store: unknown operator "${op}"`);
      }
    }
  }
  return filters;
}

/**
 * The link columns the sheet fills by looking up a name (`<field>` picked from a list, `<field>_app_id`
 * a formula): the data store fills the id itself on every write.
 */
export function nameLinkFields(schema: SchemaSpec): { field: string; idField: string; table: string }[] {
  return Object.entries(schema).flatMap(([field, raw]) => {
    const def = fieldOf(raw);
    const idField = `${field}_app_id`;
    return def.dropdownFrom && def.dropdownFrom.column === "name" && idField in schema
      ? [{ field, idField, table: def.dropdownFrom.table }]
      : [];
  });
}

/** A new row as the model would add it: defaults filled, required fields and enums checked. Throws a message. */
export function checkNewRow(input: Record<string, unknown>, schema: SchemaSpec): Record<string, unknown> {
  const row: Record<string, unknown> = { ...input };
  for (const [key, raw] of Object.entries(schema)) {
    const def = fieldOf(raw);
    if (isSheetComputed(def) || def.auto) continue;
    if ((row[key] === undefined || row[key] === null || row[key] === "") && def.default !== undefined) {
      row[key] = typeof def.default === "function" ? (def.default as () => unknown)() : def.default;
    }
  }
  checkValues(row, schema, true);
  return row;
}

/** Required fields present (on create), enum values allowed, no unknown or computed field written. */
export function checkValues(values: Record<string, unknown>, schema: SchemaSpec, creating: boolean): void {
  for (const key of Object.keys(values)) {
    if (key === "id") continue;
    if (!(key in schema)) throw new Error(`unknown field "${key}"`);
    if (values[key] !== undefined && isSheetComputed(fieldOf(schema[key]!))) throw new Error(`"${key}" is computed by the sheet`);
  }
  for (const [key, raw] of Object.entries(schema)) {
    const def = fieldOf(raw);
    const value = values[key];
    const empty = value === undefined || value === null || value === "";
    if (def.required && !def.auto && !isSheetComputed(def) && empty && (creating || key in values)) {
      throw new Error(`"${key}" is required`);
    }
    if (!empty && def.enum && !def.enum.includes(value)) throw new Error(`"${key}" must be one of ${def.enum.join(", ")}`);
  }
}
