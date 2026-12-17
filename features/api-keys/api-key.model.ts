import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { withLiveSession } from "@/lib/sessions";
import { toRole, type Role } from "@/lib/roles";
import type { KeyAccess } from "./api-key.rules";

// The api_keys, api_rate and api_requests tables (migration 0016). Only the key's SHA-256 is stored.

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  role: Role;
  access: KeyAccess;
  createdBy: string;
  createdByName: string;
  createdAt: Date;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}

// every column but the hash, and the name of the person who made the key
const columns = {
  id: true,
  name: true,
  prefix: true,
  role: true,
  access: true,
  created_by: true,
  created_at: true,
  expires_at: true,
  last_used_at: true,
  revoked_at: true,
  users_api_keys_created_byTousers: { select: { display_name: true } },
} as const;

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  role: string;
  access: string;
  created_by: string;
  created_at: Date;
  expires_at: Date | null;
  last_used_at: Date | null;
  revoked_at: Date | null;
  users_api_keys_created_byTousers: { display_name: string } | null;
}

function toKey(row: KeyRow): ApiKey {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    role: toRole(row.role),
    access: row.access === "write" ? "write" : "read",
    createdBy: row.created_by,
    createdByName: row.users_api_keys_created_byTousers?.display_name ?? "",
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  };
}

/** Keys newest first, revoked ones included (the list shows them greyed): one user's, or every key. */
export async function listKeys(createdBy?: string): Promise<ApiKey[]> {
  const data = await prisma().api_keys.findMany({ where: createdBy ? { created_by: createdBy } : {}, select: columns, orderBy: { created_at: "desc" } });
  return data.map(toKey);
}

export async function findKeyByHash(hash: string): Promise<ApiKey | null> {
  const data = await prisma().api_keys.findUnique({ where: { key_hash: hash }, select: columns });
  return data ? toKey(data) : null;
}

export async function findKey(id: string): Promise<ApiKey | null> {
  const data = await prisma().api_keys.findUnique({ where: { id }, select: columns });
  return data ? toKey(data) : null;
}

/**
 * Stores a new key, only while the session `sid` that makes it is live (under the maker's app-access lock): a key made by a
 * request that was running when the member signed out everywhere is not stored (Cloudflare audit F-400b9b2bdb). The new
 * key's id, or null when the session ended.
 */
export async function insertKey(row: {
  name: string;
  prefix: string;
  keyHash: string;
  role: Role;
  access: KeyAccess;
  createdBy: string;
  expiresAt: Date | null;
}, sid: string | undefined): Promise<string | null> {
  return withLiveSession(row.createdBy, sid, async (tx) => {
    const data = await tx.api_keys.create({
      data: {
        name: row.name,
        prefix: row.prefix,
        key_hash: row.keyHash,
        role: row.role,
        access: row.access,
        created_by: row.createdBy,
        expires_at: row.expiresAt,
      },
      select: { id: true },
    });
    return data.id;
  });
}

export async function revokeKey(id: string, by: string): Promise<void> {
  await prisma().api_keys.updateMany({ where: { id, revoked_at: null }, data: { revoked_at: new Date(), revoked_by: by } });
}

/** Counts a request in the key's current window; returns the hits of the window, this one included. */
export async function hitKey(id: string, windowSeconds: number): Promise<number> {
  const [{ hits }] = await prisma().$queryRaw<{ hits: number }[]>`select public.api_hit(${id}::uuid, ${windowSeconds}::integer) as hits`;
  return Number(hits);
}

/** One write made with a key, for the audit. A failure here is only printed: the write itself went through. */
export async function recordApiWrite(entry: { keyId: string; method: string; path: string; status: number; items: number; ms: number }): Promise<void> {
  try {
    await prisma().api_requests.create({
      data: { key_id: entry.keyId, method: entry.method, path: entry.path, status: entry.status, items: entry.items, ms: entry.ms },
    });
  } catch (error) {
    console.error(`[api] audit not written: ${error instanceof Error ? error.message.split("\n").at(-1) : String(error)}`);
  }
}

/** Writes older than 90 days go (the midnight job). */
export async function pruneApiWrites(): Promise<void> {
  const before = new Date(Date.now() - 90 * 86_400_000);
  await prisma().api_requests.deleteMany({ where: { created_at: { lt: before } } });
}
