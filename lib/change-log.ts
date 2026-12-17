import "server-only";
import { z } from "zod";
import { prisma } from "./prisma";
// "the table or function is not there yet": also true before migration 0005
import { isMissingJournal } from "./write-queue.rules";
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


/** A connected app writes as `mcp:<id>` (features/mcp): an API key's id, or an OAuth grant's. */
const VIA_MCP = "mcp:";

/** The name behind each `key_id`: an API key's, or the connected app's. */
async function keyNames(keyIds: string[]): Promise<Map<string, string>> {
  const bare = (id: string) => (id.startsWith(VIA_MCP) ? id.slice(VIA_MCP.length) : id);
  // the column is text, the ids it is matched against are uuids: one odd value must not fail the whole read
  const ids = [...new Set(keyIds.map(bare).filter((id) => z.guid().safeParse(id).success))];
  if (ids.length === 0) return new Map();
  const [keys, grants] = await Promise.all([
    prisma().api_keys.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
    prisma().oauth_tokens.findMany({ where: { id: { in: ids } }, select: { id: true, client_id: true } }),
  ]);
  const clients = grants.length ? await prisma().oauth_clients.findMany({ where: { client_id: { in: grants.map((g) => g.client_id) } }, select: { client_id: true, name: true } }) : [];
  const clientName = new Map(clients.map((c) => [c.client_id, c.name]));
  const names = new Map(keys.map((k) => [k.id, k.name]));
  for (const grant of grants) names.set(grant.id, clientName.get(grant.client_id) ?? "MCP");
  return new Map(keyIds.map((id) => [id, names.get(bare(id)) ?? (id.startsWith(VIA_MCP) ? "MCP" : "")]));
}

/** The latest changes, newest first; null when the database has no history table yet. */
export async function readChanges(limit = 50): Promise<ChangeEntry[] | null> {
  try {
    const rows = await prisma().change_log.findMany({ orderBy: { id: "desc" }, take: limit });
    const userIds = [...new Set(rows.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
    const keyIds = [...new Set(rows.flatMap((r) => (r.key_id ? [r.key_id] : [])))];
    const [users, keyName] = await Promise.all([
      userIds.length ? prisma().users.findMany({ where: { id: { in: userIds } }, select: { id: true, display_name: true } }) : [],
      keyNames(keyIds),
    ]);
    const userName = new Map(users.map((u) => [u.id, u.display_name]));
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
    if (isMissingJournal(error)) return null;
    throw error;
  }
}

/** Removes changes older than a year. */
export async function pruneChanges(now = new Date()): Promise<void> {
  try {
    await prisma().change_log.deleteMany({ where: { at: { lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000) } } });
  } catch (error) {
    if (!isMissingJournal(error)) throw error;
  }
}
