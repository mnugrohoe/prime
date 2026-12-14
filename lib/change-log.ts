import "server-only";
import { prisma } from "./prisma";
import { fieldChanges, type FieldChange } from "./change-log.rules";
import type { Author } from "./change-author";

// The change history of the data tables (owner, 2026-12-14; migration 0005_change_log): read for
// Settings → Developer, and kept a year. Written by a database trigger, never from here.

const KEEP_DAYS = 365;

export interface ChangeEntry {
  id: string;
  at: Date;
  tab: string;
  op: "create" | "update" | "delete" | "replace";
  source: Author["source"];
  /** The user's name, and the API key's when one was used; null for a job or a sync. */
  who: string | null;
  fields: FieldChange[];
}

/** The table is not there yet: the migration has not run on this database. */
const isMissingTable = (error: unknown) => (error as { code?: string }).code === "P2021";

/** The latest changes, newest first; null when the database has no history table yet. */
export async function readChanges(limit = 50): Promise<ChangeEntry[] | null> {
  try {
    const rows = await prisma().change_log.findMany({ orderBy: { id: "desc" }, take: limit });
    const userIds = [...new Set(rows.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
    const keyIds = [...new Set(rows.flatMap((r) => (r.key_id ? [r.key_id] : [])))];
    const [users, keys] = await Promise.all([
      userIds.length ? prisma().users.findMany({ where: { id: { in: userIds } }, select: { id: true, display_name: true } }) : [],
      keyIds.length ? prisma().api_keys.findMany({ where: { id: { in: keyIds } }, select: { id: true, name: true } }) : [],
    ]);
    const userName = new Map(users.map((u) => [u.id, u.display_name]));
    const keyName = new Map(keys.map((k) => [k.id, k.name]));
    return rows.map((r) => ({
      id: String(r.id),
      at: r.at,
      tab: r.table_name.replace(/^data_/, ""),
      op: r.op as ChangeEntry["op"],
      source: r.source as ChangeEntry["source"],
      who: [r.user_id && userName.get(r.user_id), r.key_id && keyName.get(r.key_id)].filter(Boolean).join(" · ") || null,
      fields: fieldChanges(r.before as Record<string, unknown> | null, r.after as Record<string, unknown> | null),
    }));
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

/** Removes changes older than a year. */
export async function pruneChanges(now = new Date()): Promise<void> {
  try {
    await prisma().change_log.deleteMany({ where: { at: { lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000) } } });
  } catch (error) {
    if (!isMissingTable(error)) throw error;
  }
}
