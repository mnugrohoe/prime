import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { withAppAccessLock, withLiveSession } from "@/lib/sessions";
import { ACCESS_SECONDS, CODE_SECONDS, REFRESH_SECONDS, hashSecret, newAccessToken, newCode, newRefreshToken } from "./mcp.oauth.rules";

// The database side of the OAuth door (migration 0013): clients, codes and tokens. Codes and tokens are only ever stored as
// SHA-256 hashes; a value is handed out once, in the answer that made it. Every write that makes or swaps a code or a token holds
// the member's app-access lock, the one "Sign out everywhere" takes to revoke them, so neither runs half inside the other (Cloudflare audit C2).

type Tx = Prisma.TransactionClient;

const after = (seconds: number) => new Date(Date.now() + seconds * 1000);

export interface OAuthClient {
  clientId: string;
  name: string;
  redirectUris: string[];
}

const MAX_CLIENTS = 500;

/** Deletes clients older than `age` that never got a code or a token. */
async function deleteUnusedClients(age: "1 day" | "10 minutes"): Promise<void> {
  await prisma().$executeRaw`delete from public.oauth_clients c where c.created_at < now() - ${age}::interval and not exists (select 1 from public.oauth_tokens t where t.client_id = c.client_id) and not exists (select 1 from public.oauth_codes k where k.client_id = c.client_id)`;
}

export async function createClient(name: string, redirectUris: string[]): Promise<OAuthClient> {
  // a client that never got a grant and is a day old goes, so open registration cannot fill the table
  await deleteUnusedClients("1 day");
  if ((await prisma().oauth_clients.count()) >= MAX_CLIENTS) {
    // full: unused clients a few minutes old go too, rather than refusing every new app for a day (Cloudflare audit F-a07686730a);
    // a client that is being connected right now has a code within minutes, so it stays
    await deleteUnusedClients("10 minutes");
    if ((await prisma().oauth_clients.count()) >= MAX_CLIENTS) throw new Error("TOO_MANY_CLIENTS");
  }
  const row = await prisma().oauth_clients.create({ data: { name, redirect_uris: redirectUris } });
  return { clientId: row.client_id, name: row.name, redirectUris: row.redirect_uris };
}

export async function findClient(clientId: string): Promise<OAuthClient | null> {
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) return null;
  const row = await prisma().oauth_clients.findUnique({ where: { client_id: clientId } });
  return row ? { clientId: row.client_id, name: row.name, redirectUris: row.redirect_uris } : null;
}

/** A code for a member's consent, made only while the session `sid` that consented is live. The value to put in the redirect, or null. */
export async function createCode(input: { clientId: string; userId: string; redirectUri: string; challenge: string; scope: string; resource: string }, sid: string | undefined): Promise<string | null> {
  const code = newCode();
  const made = await withLiveSession(input.userId, sid, (tx) =>
    tx.oauth_codes.create({
      data: { code_hash: hashSecret(code), client_id: input.clientId, user_id: input.userId, redirect_uri: input.redirectUri, code_challenge: input.challenge, scope: input.scope, resource: input.resource, expires_at: after(CODE_SECONDS) },
    }),
  );
  void prisma().oauth_codes.deleteMany({ where: { expires_at: { lt: new Date(Date.now() - 3600_000) } } }).catch(() => undefined);
  return made ? code : null;
}

export interface Grant {
  clientId: string;
  userId: string;
  redirectUri: string;
  challenge: string;
  scope: string;
  resource: string;
}

export interface Issued {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scope: string;
}

/**
 * Uses a code once and, when `accept` says the request fits it (client, address, verifier), swaps it for tokens, in one step
 * under the member's lock. A code used before revokes everything it started (it was replayed). Null when it is unknown,
 * expired, used or not accepted; a code that was not accepted is used up all the same.
 */
export async function exchangeCode(code: string, accept: (grant: Grant) => boolean): Promise<Issued | null> {
  const hash = hashSecret(code);
  const first = await prisma().oauth_codes.findUnique({ where: { code_hash: hash }, select: { user_id: true } });
  if (!first) return null;
  return withAppAccessLock(first.user_id, async (tx) => {
    // read again under the lock: a revoke or another use of the code that ran meanwhile shows now
    const row = await tx.oauth_codes.findUnique({ where: { code_hash: hash } });
    if (!row) return null;
    if (row.used_at) {
      await revokeFamilyIn(tx, hash);
      return null;
    }
    if (row.expires_at <= new Date()) return null;
    await tx.oauth_codes.update({ where: { code_hash: hash }, data: { used_at: new Date() } });
    const grant: Grant = { clientId: row.client_id, userId: row.user_id, redirectUri: row.redirect_uri, challenge: row.code_challenge, scope: row.scope, resource: row.resource };
    if (!accept(grant)) return null;
    return issueTokens(tx, grant, hash);
  });
}

async function issueTokens(tx: Tx, grant: { clientId: string; userId: string; scope: string; resource: string }, family: string): Promise<Issued> {
  const accessToken = newAccessToken();
  const refreshToken = newRefreshToken();
  await tx.oauth_tokens.create({
    data: { family, client_id: grant.clientId, user_id: grant.userId, access_hash: hashSecret(accessToken), refresh_hash: hashSecret(refreshToken), scope: grant.scope, resource: grant.resource, access_expires_at: after(ACCESS_SECONDS), refresh_expires_at: after(REFRESH_SECONDS) },
  });
  return { accessToken, refreshToken, expiresIn: ACCESS_SECONDS, scope: grant.scope };
}

/**
 * Swaps a refresh token for a new pair, under the member's lock. A refresh token that was already swapped or revoked is a
 * replay: the whole family is revoked, also when two requests bring it at once (Cloudflare audit X-b3060071ea).
 */
export async function rotateRefresh(refreshToken: string, clientId: string): Promise<Issued | null> {
  const refreshHash = hashSecret(refreshToken);
  const first = await prisma().oauth_tokens.findUnique({ where: { refresh_hash: refreshHash }, select: { user_id: true, client_id: true } });
  if (!first || first.client_id !== clientId) return null;
  return withAppAccessLock(first.user_id, async (tx) => {
    const row = await tx.oauth_tokens.findUnique({ where: { refresh_hash: refreshHash } });
    if (!row) return null;
    if (row.revoked_at || row.rotated_at) {
      await revokeFamilyIn(tx, row.family);
      return null;
    }
    if (row.refresh_expires_at <= new Date()) return null;
    await tx.oauth_tokens.update({ where: { id: row.id }, data: { rotated_at: new Date(), revoked_at: new Date() } });
    return issueTokens(tx, { clientId: row.client_id, userId: row.user_id, scope: row.scope, resource: row.resource }, row.family);
  });
}

async function revokeFamilyIn(tx: Tx, family: string): Promise<void> {
  await tx.oauth_tokens.updateMany({ where: { family, revoked_at: null }, data: { revoked_at: new Date() } });
}

/** Revokes every token of a grant (Disconnect), under its member's lock, so a swap that was running cannot leave a live pair behind. */
export async function revokeFamily(family: string): Promise<void> {
  const any = await prisma().oauth_tokens.findFirst({ where: { family }, select: { user_id: true } });
  if (!any) return;
  await withAppAccessLock(any.user_id, (tx) => revokeFamilyIn(tx, family));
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
