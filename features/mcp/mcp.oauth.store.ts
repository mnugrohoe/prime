import "server-only";
import { prisma } from "@/lib/prisma";
import { ACCESS_SECONDS, CODE_SECONDS, REFRESH_SECONDS, hashSecret, newAccessToken, newCode, newRefreshToken } from "./mcp.oauth.rules";

// The database side of the OAuth door (migration 0013): clients, codes and tokens. Codes and tokens are only ever stored as
// SHA-256 hashes; a value is handed out once, in the answer that made it.

const after = (seconds: number) => new Date(Date.now() + seconds * 1000);

export interface OAuthClient {
  clientId: string;
  name: string;
  redirectUris: string[];
}

export async function createClient(name: string, redirectUris: string[]): Promise<OAuthClient> {
  // a client that never got a grant and is a day old goes, so open registration cannot fill the table
  await prisma().$executeRaw`delete from public.oauth_clients c where c.created_at < now() - interval '1 day' and not exists (select 1 from public.oauth_tokens t where t.client_id = c.client_id) and not exists (select 1 from public.oauth_codes k where k.client_id = c.client_id)`;
  if ((await prisma().oauth_clients.count()) >= 500) throw new Error("TOO_MANY_CLIENTS");
  const row = await prisma().oauth_clients.create({ data: { name, redirect_uris: redirectUris } });
  return { clientId: row.client_id, name: row.name, redirectUris: row.redirect_uris };
}

export async function findClient(clientId: string): Promise<OAuthClient | null> {
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) return null;
  const row = await prisma().oauth_clients.findUnique({ where: { client_id: clientId } });
  return row ? { clientId: row.client_id, name: row.name, redirectUris: row.redirect_uris } : null;
}

/** A code for a member's consent. Returns the value to put in the redirect. */
export async function createCode(input: { clientId: string; userId: string; redirectUri: string; challenge: string; scope: string; resource: string }): Promise<string> {
  const code = newCode();
  await prisma().oauth_codes.create({
    data: { code_hash: hashSecret(code), client_id: input.clientId, user_id: input.userId, redirect_uri: input.redirectUri, code_challenge: input.challenge, scope: input.scope, resource: input.resource, expires_at: after(CODE_SECONDS) },
  });
  void prisma().oauth_codes.deleteMany({ where: { expires_at: { lt: new Date(Date.now() - 3600_000) } } }).catch(() => undefined);
  return code;
}

export interface Grant {
  clientId: string;
  userId: string;
  redirectUri: string;
  challenge: string;
  scope: string;
  resource: string;
}

/** Uses a code once. A code used before revokes everything it started (it was replayed). Null when it is unknown, expired or used. */
export async function consumeCode(code: string): Promise<Grant | null> {
  const hash = hashSecret(code);
  const row = await prisma().oauth_codes.findUnique({ where: { code_hash: hash } });
  if (!row) return null;
  if (row.used_at) {
    await revokeFamily(hash);
    return null;
  }
  const taken = await prisma().oauth_codes.updateMany({ where: { code_hash: hash, used_at: null, expires_at: { gt: new Date() } }, data: { used_at: new Date() } });
  if (taken.count !== 1) return null;
  return { clientId: row.client_id, userId: row.user_id, redirectUri: row.redirect_uri, challenge: row.code_challenge, scope: row.scope, resource: row.resource };
}

export interface Issued {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scope: string;
}

export async function issueTokens(grant: { clientId: string; userId: string; scope: string; resource: string }, family: string): Promise<Issued> {
  const accessToken = newAccessToken();
  const refreshToken = newRefreshToken();
  await prisma().oauth_tokens.create({
    data: { family, client_id: grant.clientId, user_id: grant.userId, access_hash: hashSecret(accessToken), refresh_hash: hashSecret(refreshToken), scope: grant.scope, resource: grant.resource, access_expires_at: after(ACCESS_SECONDS), refresh_expires_at: after(REFRESH_SECONDS) },
  });
  return { accessToken, refreshToken, expiresIn: ACCESS_SECONDS, scope: grant.scope };
}

/** The code's hash is the family of what it starts. */
export const familyOfCode = (code: string) => hashSecret(code);

/** Swaps a refresh token for a new pair. A refresh token that was already swapped is a replay: the whole family is revoked. */
export async function rotateRefresh(refreshToken: string, clientId: string): Promise<Issued | null> {
  const row = await prisma().oauth_tokens.findUnique({ where: { refresh_hash: hashSecret(refreshToken) } });
  if (!row || row.client_id !== clientId) return null;
  if (row.revoked_at || row.rotated_at) {
    await revokeFamily(row.family);
    return null;
  }
  if (row.refresh_expires_at <= new Date()) return null;
  const swapped = await prisma().oauth_tokens.updateMany({ where: { id: row.id, rotated_at: null, revoked_at: null }, data: { rotated_at: new Date(), revoked_at: new Date() } });
  if (swapped.count !== 1) return null;
  return issueTokens({ clientId: row.client_id, userId: row.user_id, scope: row.scope, resource: row.resource }, row.family);
}

export async function revokeFamily(family: string): Promise<void> {
  await prisma().oauth_tokens.updateMany({ where: { family, revoked_at: null }, data: { revoked_at: new Date() } });
}

export interface AccessGrant {
  id: string;
  userId: string;
  clientName: string;
  scope: string;
  resource: string;
}

/** The live grant behind an access token, or null (unknown, expired, revoked). */
export async function findAccess(accessToken: string): Promise<AccessGrant | null> {
  const row = await prisma().oauth_tokens.findUnique({ where: { access_hash: hashSecret(accessToken) } });
  if (!row || row.revoked_at || row.access_expires_at <= new Date()) return null;
  const client = await prisma().oauth_clients.findUnique({ where: { client_id: row.client_id }, select: { name: true } });
  void prisma().oauth_tokens.update({ where: { id: row.id }, data: { last_used_at: new Date() } }).catch(() => undefined);
  return { id: row.id, userId: row.user_id, clientName: client?.name ?? "", scope: row.scope, resource: row.resource };
}

export interface Connection {
  family: string;
  clientName: string;
  userId: string;
  userName: string;
  scope: string;
  connectedAt: Date;
  lastUsedAt: Date | null;
}

/** The apps with a live grant: a member's own, or everyone's when `userId` is undefined. One row per grant (family). */
export async function listConnections(userId?: string): Promise<Connection[]> {
  const rows = await prisma().oauth_tokens.findMany({ where: { revoked_at: null, refresh_expires_at: { gt: new Date() }, ...(userId ? { user_id: userId } : {}) }, orderBy: { created_at: "desc" } });
  const seen = new Set<string>();
  const live = rows.filter((r) => (seen.has(r.family) ? false : (seen.add(r.family), true)));
  const [clients, users] = await Promise.all([
    prisma().oauth_clients.findMany({ where: { client_id: { in: [...new Set(live.map((r) => r.client_id))] } }, select: { client_id: true, name: true } }),
    prisma().users.findMany({ where: { id: { in: [...new Set(live.map((r) => r.user_id))] } }, select: { id: true, display_name: true } }),
  ]);
  return live.map((r) => ({
    family: r.family,
    clientName: clients.find((c) => c.client_id === r.client_id)?.name ?? "",
    userId: r.user_id,
    userName: users.find((u) => u.id === r.user_id)?.display_name ?? "",
    scope: r.scope,
    connectedAt: r.created_at,
    lastUsedAt: r.last_used_at,
  }));
}
