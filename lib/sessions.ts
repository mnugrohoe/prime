import "server-only";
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

/**
 * Ends what a member's login gave to other programs: their API keys and the AI apps connected by OAuth. Called
 * wherever every other session of the login ends (a new password, "Sign out everywhere", a lock, a lost phone), so a
 * key or app made from a stolen session does not outlive the session (audit S1, 2026-12-17). `by` names who did it.
 */
export async function revokeAppAccess(userId: string, by?: string): Promise<void> {
  const now = new Date();
  await prisma().$transaction([
    prisma().api_keys.updateMany({ where: { created_by: userId, revoked_at: null }, data: { revoked_at: now, revoked_by: by ?? null } }),
    prisma().oauth_tokens.updateMany({ where: { user_id: userId, revoked_at: null }, data: { revoked_at: now } }),
  ]);
}

/** The midnight job: expired rows, and revoked ones after 30 days. */
export async function pruneSessions(): Promise<void> {
  await prisma().sessions.deleteMany({
    where: { OR: [{ expires_at: { lt: new Date() } }, { revoked_at: { lt: new Date(Date.now() - 30 * 86_400_000) } }] },
  });
}
