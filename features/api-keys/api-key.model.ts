import "server-only";
import { createHash } from "node:crypto";
import { supabase } from "@/lib/supabase";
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

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  role: string;
  access: string;
  created_by: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  users: { display_name: string } | null;
}

const columns = "id, name, prefix, role, access, created_by, created_at, expires_at, last_used_at, revoked_at, users!api_keys_created_by_fkey(display_name)";
const date = (value: string | null) => (value ? new Date(value) : null);

function toKey(row: KeyRow): ApiKey {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    role: toRole(row.role),
    access: row.access === "write" ? "write" : "read",
    createdBy: row.created_by,
    createdByName: row.users?.display_name ?? "",
    createdAt: new Date(row.created_at),
    expiresAt: date(row.expires_at),
    lastUsedAt: date(row.last_used_at),
    revokedAt: date(row.revoked_at),
  };
}

/** Keys newest first, revoked ones included (the list shows them greyed): one user's, or every key. */
export async function listKeys(createdBy?: string): Promise<ApiKey[]> {
  let query = supabase().from("api_keys").select(columns);
  if (createdBy) query = query.eq("created_by", createdBy);
  const { data, error } = await query.order("created_at", { ascending: false }).returns<KeyRow[]>();
  if (error) throw error;
  return data.map(toKey);
}

export async function findKeyByHash(hash: string): Promise<ApiKey | null> {
  const { data, error } = await supabase().from("api_keys").select(columns).eq("key_hash", hash).maybeSingle<KeyRow>();
  if (error) throw error;
  return data ? toKey(data) : null;
}

export async function findKey(id: string): Promise<ApiKey | null> {
  const { data, error } = await supabase().from("api_keys").select(columns).eq("id", id).maybeSingle<KeyRow>();
  if (error) throw error;
  return data ? toKey(data) : null;
}

export async function insertKey(row: {
  name: string;
  prefix: string;
  keyHash: string;
  role: Role;
  access: KeyAccess;
  createdBy: string;
  expiresAt: Date | null;
}): Promise<string> {
  const { data, error } = await supabase()
    .from("api_keys")
    .insert({
      name: row.name,
      prefix: row.prefix,
      key_hash: row.keyHash,
      role: row.role,
      access: row.access,
      created_by: row.createdBy,
      expires_at: row.expiresAt?.toISOString() ?? null,
    })
    .select("id")
    .single<{ id: string }>();
  if (error) throw error;
  return data.id;
}

export async function revokeKey(id: string, by: string): Promise<void> {
  const { error } = await supabase()
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString(), revoked_by: by })
    .eq("id", id)
    .is("revoked_at", null);
  if (error) throw error;
}

/** Counts a request in the key's current window; returns the hits of the window, this one included. */
export async function hitKey(id: string, windowSeconds: number): Promise<number> {
  const { data, error } = await supabase().rpc("api_hit", { p_key: id, p_window_seconds: windowSeconds });
  if (error) throw error;
  return Number(data);
}

/** One write made with a key, for the audit. A failure here is only printed: the write itself went through. */
export async function recordApiWrite(entry: { keyId: string; method: string; path: string; status: number; items: number; ms: number }): Promise<void> {
  const { error } = await supabase().from("api_requests").insert({
    key_id: entry.keyId,
    method: entry.method,
    path: entry.path,
    status: entry.status,
    items: entry.items,
    ms: entry.ms,
  });
  if (error) console.error(`[api] audit not written: ${error.message}`);
}

/** Writes older than 90 days go (the midnight job). */
export async function pruneApiWrites(): Promise<void> {
  const before = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const { error } = await supabase().from("api_requests").delete().lt("created_at", before);
  if (error) throw error;
}
