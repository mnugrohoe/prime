import "server-only";
import type { Prisma } from "./generated/prisma/client";
import { prisma } from "./prisma";
import { SESSION_MAX_AGE } from "./session-token";
import type { Origin } from "./session-info.rules";

// The `sessions` table: one row per signed-in device. A revoked, expired or missing row ends the token
// that names it (features/auth). Revoking also drops the device's push subscription.

export interface SessionRow {
  id: string;
  userId: string;
  createdAt: Date;
  lastSeenAt: Date;
  userAgent: string | null;
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
}

const columns = {
  id: true,
  user_id: true,
  created_at: true,
  last_seen_at: true,
  user_agent: true,
  ip: true,
  city: true,
  region: true,
  country: true,
} as const;

type Columns = {
  id: string;
  user_id: string;
  created_at: Date;
  last_seen_at: Date;
  user_agent: string | null;
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
};

const toRow = (r: Columns): SessionRow => ({
  id: r.id,
  userId: r.user_id,
  createdAt: r.created_at,
  lastSeenAt: r.last_seen_at,
  userAgent: r.user_agent,
  ip: r.ip,
  city: r.city,
  region: r.region,
  country: r.country,
});

const live = () => ({ revoked_at: null, expires_at: { gt: new Date() } });
const values = (o: Origin) => ({ user_agent: o.userAgent, ip: o.ip, city: o.city, region: o.region, country: o.country });

export async function startSession(userId: string, origin: Origin): Promise<string> {
  const row = await prisma().sessions.create({
    data: { user_id: userId, expires_at: new Date(Date.now() + SESSION_MAX_AGE * 1000), ...values(origin) },
    select: { id: true },
  });
  return row.id;
}

export async function findLiveSession(id: string): Promise<SessionRow | null> {
  const row = await prisma().sessions.findFirst({ where: { id, ...live() }, select: columns });
  return row ? toRow(row) : null;
}

export async function touchSession(id: string, origin: Origin): Promise<void> {
  await prisma().sessions.updateMany({ where: { id }, data: { last_seen_at: new Date(), ...values(origin) } });
}

/** The signed-in devices of the members, the last used first. */
export async function liveSessions(userIds: string[]): Promise<SessionRow[]> {
  const rows = await prisma().sessions.findMany({
    where: { user_id: { in: userIds }, ...live() },
    select: columns,
    orderBy: { last_seen_at: "desc" },
  });
  return rows.map(toRow);
}

/** Ends sessions of one member: one (`id`), or all but `except`. False when none matched. */
export async function revokeSessions(userId: string, which: { id?: string; except?: string } = {}): Promise<boolean> {
  const where = { user_id: userId, revoked_at: null, ...(which.id ? { id: which.id } : which.except ? { id: { not: which.except } } : {}) };
  const ids = (await prisma().sessions.findMany({ where, select: { id: true } })).map((r) => r.id);
  if (ids.length === 0) return false;
  await prisma().$transaction([
    prisma().sessions.updateMany({ where: { id: { in: ids } }, data: { revoked_at: new Date() } }),
    prisma().push_subscriptions.deleteMany({ where: { session_id: { in: ids } } }),
  ]);
  return true;
}

type Tx = Prisma.TransactionClient;

/**
 * Holds the member's app-access lock until the transaction ends. `revokeAppAccess` takes it, and so does every write that
 * hands out a way in without a password (an API key, an OAuth code or token, a Telegram link or its code), so a grant made
 * by a request that was already running when the member revoked cannot slip in after the revoke (Cloudflare audit C2).
 */
export async function lockAppAccess(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`select count(*)::int as held from (select pg_advisory_xact_lock(hashtextextended(${`app-access:${userId}`}, 0))) as l`;
}

/** Runs `write` under the member's app-access lock. */
export function withAppAccessLock<T>(userId: string, write: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma().$transaction(async (tx) => {
    await lockAppAccess(tx, userId);
    return write(tx);
  });
}

/**
 * Runs `write` under the member's app-access lock only while the session `sid` is still live; null otherwise. For a grant
 * made from a session: one that a revoke ended a moment ago makes nothing (Cloudflare audit C2).
 */
export async function withLiveSession<T>(userId: string, sid: string | undefined, write: (tx: Tx) => Promise<T>): Promise<T | null> {
  if (!sid) return null;
  return withAppAccessLock(userId, async (tx) => {
    const alive = await tx.sessions.count({ where: { id: sid, user_id: userId, ...live() } });
    return alive === 1 ? write(tx) : null;
  });
}

/**
 * Ends what a member's login gave to other programs: their API keys, the AI apps connected by OAuth with their codes not yet
 * swapped, the linked Telegram chat with its codes, and any password reset link not yet used. Called wherever every other
 * session of the login ends (a new password, "Sign out everywhere", a lock, a lost phone, a reset), after the sessions end,
 * so a key, app, chat or link made from a stolen session does not outlive the session (audit S1, Cloudflare audit C2,
 * 2026-12-17). `by` names who did it.
 */
export async function revokeAppAccess(userId: string, by?: string): Promise<void> {
  await withAppAccessLock(userId, async (tx) => {
    const now = new Date();
    await tx.api_keys.updateMany({ where: { created_by: userId, revoked_at: null }, data: { revoked_at: now, revoked_by: by ?? null } });
    await tx.oauth_tokens.updateMany({ where: { user_id: userId, revoked_at: null }, data: { revoked_at: now } });
    await tx.oauth_codes.updateMany({ where: { user_id: userId, used_at: null }, data: { used_at: now } });
    await tx.telegram_links.deleteMany({ where: { user_id: userId } });
    await tx.telegram_link_codes.deleteMany({ where: { user_id: userId } });
    await tx.password_reset_tokens.updateMany({ where: { user_id: userId, used_at: null }, data: { used_at: now } });
  });
}

/** The midnight job: expired rows, and revoked ones after 30 days. */
export async function pruneSessions(): Promise<void> {
  await prisma().sessions.deleteMany({
    where: { OR: [{ expires_at: { lt: new Date() } }, { revoked_at: { lt: new Date(Date.now() - 30 * 86_400_000) } }] },
  });
}
