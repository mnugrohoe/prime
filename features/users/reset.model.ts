import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sameEmail } from "@/features/auth/auth.rules";
import { clearWrongPasswordLock, endMemberSessions, usernameSchema } from "./user.model";
import { withoutAdminLock } from "@/lib/notice-filter";

// Password reset tokens (F7, docs/11-AUTH-SECURITY.md §5): 32 random bytes in the link, only their
// SHA-256 stored, single use, valid for 60 minutes. Unlock emails go to every Admin and Developer.

export const RESET_MINUTES = 60;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Where "Forgot password?" sends the link (owner 2026-12-06: username or email): the login and its email,
 * or null when nothing matches or the login has no email.
 */
export async function findResetTarget(
  login: string,
): Promise<{ id: string; displayName: string; locale: string; email: string } | null> {
  const text = login.trim();
  const select = { id: true, display_name: true, locale: true, email: true } as const;
  let data;
  if (text.includes("@")) {
    // emails are unique whatever their case (users_email_key on lower(email))
    // the insensitive match is an ILIKE, where "%" and "_" match anything: keep only the exact email (O-004)
    const rows = await prisma().users.findMany({ where: { email: { equals: text, mode: "insensitive" } }, select, take: 20 });
    data = rows.find((row) => sameEmail(row.email, text));
  } else {
    const username = usernameSchema.safeParse(text);
    if (!username.success) return null;
    data = await prisma().users.findUnique({ where: { username: username.data }, select });
  }
  return data?.email ? { id: data.id, displayName: data.display_name, locale: data.locale, email: data.email } : null;
}

/** A user's email and name, for an Admin's "send reset email". */
export async function findEmailOf(id: string): Promise<{ email: string | null; displayName: string; locale: string } | null> {
  const data = await prisma().users.findUnique({ where: { id }, select: { email: true, display_name: true, locale: true } });
  return data ? { email: data.email, displayName: data.display_name, locale: data.locale } : null;
}

/** Admins and Developers with an email and email alerts allowed, for the unlock request email (Q79). */
export async function listManagerEmails(): Promise<{ id: string; email: string; locale: string }[]> {
  const data = await prisma().users.findMany({
    where: { role: { in: ["ADMIN", "DEVELOPER"] }, ...withoutAdminLock, email: { not: null } },
    select: { id: true, email: true, locale: true },
  });
  return data.map((u) => ({ id: u.id, email: u.email!, locale: u.locale }));
}

/** Every Admin and Developer who can sign in, with an email or not: who a push for them goes to. */
export async function listManagerIds(): Promise<string[]> {
  const data = await prisma().users.findMany({ where: { role: { in: ["ADMIN", "DEVELOPER"] }, ...withoutAdminLock }, select: { id: true } });
  return data.map((u) => u.id);
}

/** A new token for the user; older unused ones stop working. Returns the token for the link only. */
/** When the reset links of the last hour were made for this login, for the request limit (audit S4). */
export async function recentResetTimes(userId: string, now = new Date()): Promise<Date[]> {
  const rows = await prisma().password_reset_tokens.findMany({
    where: { user_id: userId, created_at: { gte: new Date(now.getTime() - 60 * 60_000) } },
    select: { created_at: true },
  });
  return rows.map((row) => row.created_at);
}

export async function createResetToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma().$transaction([
    prisma().password_reset_tokens.updateMany({ where: { user_id: userId, used_at: null }, data: { used_at: new Date() } }),
    prisma().password_reset_tokens.create({
      data: { user_id: userId, token_hash: hash(token), expires_at: new Date(Date.now() + RESET_MINUTES * 60_000) },
    }),
  ]);
  return token;
}

/**
 * The login a token is for, when the token is unused and not expired; reading it does not use it up.
 * The reset page shows it, so nobody wonders which login they are changing (owner 2026-12-06).
 */
export async function findResetTokenOwner(token: string): Promise<{ username: string; displayName: string } | null> {
  const data = await prisma().password_reset_tokens.findFirst({
    where: { token_hash: hash(token), used_at: null, expires_at: { gt: new Date() } },
    select: { users: { select: { username: true, display_name: true } } },
  });
  return data ? { username: data.users.username, displayName: data.users.display_name } : null;
}

/**
 * Uses the token and sets the new password in one go: the token is marked used first, with a filter
 * on `used_at is null`, so two submits of one link cannot both win. Ends every session (Q78).
 * The login's username, or null when the token is unknown, used or expired.
 */
export async function resetPasswordWithToken(token: string, passwordHash: string): Promise<string | null> {
  const [used] = await prisma().password_reset_tokens.updateManyAndReturn({
    where: { token_hash: hash(token), used_at: null, expires_at: { gt: new Date() } },
    data: { used_at: new Date() },
    select: { user_id: true },
  });
  if (!used) return null;
  const user = await prisma().users.update({
    where: { id: used.user_id },
    data: { password_hash: passwordHash },
    select: { username: true },
  });
  // a lock from wrong passwords ends with the reset; an Admin's lock stays (Cloudflare audit X-134e0878fb)
  await clearWrongPasswordLock(used.user_id);
  await endMemberSessions(used.user_id);
  return user.username;
}
