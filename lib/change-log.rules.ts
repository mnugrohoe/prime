// How a line of the change history reads (Settings → Developer). Pure.

export interface FieldChange {
  field: string;
  from: string | null;
  to: string | null;
}

type Row = Record<string, unknown> | null;

/** Columns that say nothing to a reader. */
const hidden = new Set(["app_id", "updated_at", "synced_at", "sheet_hash", "readable_id", "curr", "type", "amount_idr"]);

const text = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

/**
 * The fields of a change: what differs for an update, what the row held for a create or a delete. Empty
 * columns are left out, and a link id when the row names it beside it.
 */
export function fieldChanges(before: Row, after: Row): FieldChange[] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys.flatMap((field) => {
    if (hidden.has(field)) return [];
    if (field.endsWith("_app_id")) {
      const name = field.slice(0, -"_app_id".length);
      if (text(before?.[name]) !== null || text(after?.[name]) !== null) return [];
    }
    const from = text(before?.[field]);
    const to = text(after?.[field]);
    return from === null && to === null ? [] : [{ field, from, to }];
  });
}
