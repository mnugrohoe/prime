// The nightly mirror's row shape (R1.2, docs/04-DATABASE.md "mirror_*"). Pure.

/** `mirror_<tab>`: the Supabase copy of a Sheets Table. */
export const mirrorTable = (tab: string) => `mirror_${tab}`;

const isMidnightUtc = (date: Date) =>
  date.getUTCHours() === 0 && date.getUTCMinutes() === 0 && date.getUTCSeconds() === 0 && date.getUTCMilliseconds() === 0;

/**
 * A row as read by gsheet-orm, as the mirror stores it: `id` becomes `app_id`, a calendar date
 * (00:00 UTC) becomes `yyyy-MM-dd` for the `date` columns, other times stay ISO, an invalid date is null,
 * and `synced_at` is stamped. Keys the table lacks are dropped by the database.
 */
export function toMirrorRow(row: Record<string, unknown>, syncedAt: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const name = key === "id" ? "app_id" : key;
    if (value instanceof Date) {
      out[name] = Number.isNaN(value.getTime()) ? null : isMidnightUtc(value) ? value.toISOString().slice(0, 10) : value.toISOString();
    } else {
      out[name] = value === undefined || value === "" ? null : value;
    }
  }
  out.synced_at = syncedAt;
  return out;
}
