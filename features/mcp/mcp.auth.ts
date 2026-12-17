import "server-only";
import { signInWithKey } from "@/features/api";
import { hitKey } from "@/features/api-keys";
import type { CurrentUser } from "@/features/auth";
import { findUserById } from "@/features/users";
import { resourceUrl } from "./mcp.oauth.handlers";
import { bearerOf, canWrite } from "./mcp.oauth.rules";
import { findAccess } from "./mcp.oauth.store";

// Who is calling the MCP door: an API key (docs/18-REST-API.md) or an OAuth access token (another AI app, after the member
// consented). Both give the same answer: a member, what they may do (read or write), and an id for the rate limit and the audit.

export interface McpCaller {
  user: CurrentUser;
  /** "write" lets the write tools exist; "read" only reads. The member's own role still decides each resource. */
  access: "read" | "write";
  /** Names the caller in the audit and the rate limit. */
  id: string;
  /** An API key's id is a row of api_keys, which the write audit points at; an OAuth grant is audited in the change log instead. */
  kind: "key" | "oauth";
  /** What the person sees in the list of connected apps. */
  label: string;
}

async function memberOf(userId: string): Promise<CurrentUser | null> {
  const member = await findUserById(userId);
  if (!member || member.adminLocked) return null;
  return { id: member.id, name: member.displayName, role: member.role, person: member.person, timezone: member.timezone, locale: member.locale, debugMode: false };
}

/** The caller of this request, or null (no or a bad credential: one answer for every case). */
export async function authenticate(headers: Headers): Promise<McpCaller | null> {
  const bearer = bearerOf(headers.get("authorization"));
  if (bearer) {
    const grant = await findAccess(bearer);
    // the token was issued for this resource and for no other (RFC 8707)
    if (!grant || grant.resource !== resourceUrl()) return null;
    const user = await memberOf(grant.userId);
    if (!user) return null;
    return { user, access: canWrite(grant.scope) ? "write" : "read", id: grant.id, kind: "oauth", label: grant.clientName };
  }
  const signed = await signInWithKey(headers);
  if (!signed) return null;
  return { user: signed.user, access: signed.key.access === "write" ? "write" : "read", id: signed.key.id, kind: "key", label: signed.key.name };
}

export const RATE_LIMIT = 120;
export const RATE_WINDOW_SECONDS = 60;

// An API key is counted in the database (api_rate follows api_keys); an OAuth grant is counted in memory per server
// instance, which is a floor and not an exact limit on a serverless host.
const windows = new Map<string, { start: number; hits: number }>();

/** Calls the caller made in the last minute, counting this one. */
export async function hit(caller: McpCaller): Promise<number> {
  if (caller.kind === "key") return hitKey(caller.id, RATE_WINDOW_SECONDS);
  const now = Date.now();
  const current = windows.get(caller.id);
  if (!current || now - current.start >= RATE_WINDOW_SECONDS * 1000) {
    if (windows.size > 5000) windows.clear();
    windows.set(caller.id, { start: now, hits: 1 });
    return 1;
  }
  current.hits += 1;
  return current.hits;
}
