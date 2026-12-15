import "server-only";
import { signInWithKey } from "@/features/api";
import { hitKey } from "@/features/api-keys";
import type { CurrentUser } from "@/features/auth";

// Who is calling the MCP door. An API key (docs/18-REST-API.md) for now; OAuth tokens join it (slice 3) and both
// give the same answer: a member, what they may do (read or write), and an id for the rate limit and the audit.

export interface McpCaller {
  user: CurrentUser;
  /** "write" lets the write tools exist; "read" only reads. The member's own role still decides each resource. */
  access: "read" | "write";
  /** Names the caller in the audit and the rate limit. */
  id: string;
  /** An API key's id is a row of api_keys, which the write audit points at; another kind of caller is audited differently. */
  kind: "key" | "oauth";
  /** What the person sees in the list of connected apps. */
  label: string;
}

/** The caller of this request, or null (no or a bad credential: one answer for every case). */
export async function authenticate(headers: Headers): Promise<McpCaller | null> {
  const signed = await signInWithKey(headers);
  if (!signed) return null;
  return { user: signed.user, access: signed.key.access === "write" ? "write" : "read", id: signed.key.id, kind: "key", label: signed.key.name };
}

export const RATE_LIMIT = 120;
export const RATE_WINDOW_SECONDS = 60;

/** Calls the caller made in the last minute, counting this one. */
export const hit = (caller: McpCaller) => hitKey(caller.id, RATE_WINDOW_SECONDS);
