import { revokeAppAccess, revokeSessions } from "@/lib/sessions";
import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation } from "@/lib/prisma-rows";
import { adminLocked, lockedNow, MAX_FAILED_ATTEMPTS, sameEmail } from "@/features/auth/auth.rules";

// Credentials stay in Supabase, never the spreadsheet (Q5); password_hash never leaves users and auth.

export { roles, type Role } from "@/lib/roles";
import type { Role } from "@/lib/roles";
export const loginPersons = ["Suami", "Istri", "Kids"] as const;

export type LoginPerson = (typeof loginPersons)[number];

/** The user as the app sees it. No password hash, no counters. */
export interface AppUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  timezone: string;
  locale: string;
  sessionVersion: number;
  /** Any lock: holds back password sign-in. */
  locked: boolean;
  /** An Admin's lock: also ends sessions, API keys, connected AI apps, the Telegram chat and notices. */
  adminLocked: boolean;
  /** Developer debug mode (migration 0007); stored for anyone, used for Developers only. */
  debugMode: boolean;
}

/** Only for the login check. */
export interface UserCredentials extends AppUser {
  passwordHash: string;
  failedAttempts: number;
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/);

const columns = {
  id: true,
  username: true,
  display_name: true,
  role: true,
  person: true,
  email: true,
  timezone: true,
  locale: true,
  session_version: true,
  locked_at: true,
  failed_attempts: true,
  debug_mode: true,
} as const;
const credentialColumns = { ...columns, password_hash: true } as const;

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: string;
  person: string | null;
  email: string | null;
  timezone: string;
  locale: string;
  session_version: number;
  locked_at: Date | null;
  failed_attempts: number;
  debug_mode: boolean;
}

function toAppUser(row: UserRow): AppUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role as Role,
    person: row.person as LoginPerson | null,
    email: row.email,
    timezone: row.timezone,
    locale: row.locale,
    sessionVersion: row.session_version,
    // a lock from wrong passwords ends by itself after 15 minutes (audit S4)
    locked: lockedNow(row.locked_at, row.failed_attempts),
    adminLocked: adminLocked(row.locked_at, row.failed_attempts),
    debugMode: row.debug_mode,
  };
}

export async function findUserById(id: string): Promise<AppUser | null> {
  const data = await prisma().users.findUnique({ where: { id }, select: columns });
  return data ? toAppUser(data) : null;
}

export async function findCredentialsByUsername(username: string): Promise<UserCredentials | null> {
  const data = await prisma().users.findUnique({ where: { username }, select: credentialColumns });
  if (!data) return null;
  return { ...toAppUser(data), passwordHash: data.password_hash, failedAttempts: data.failed_attempts };
}

/**
 * Credentials by what was typed in the sign-in field (owner 2026-12-06): an email (any case; emails are
 * unique by lower(email)) or a username. Null when nothing matches.
 */
export async function findCredentialsByLogin(login: string): Promise<UserCredentials | null> {
  const text = login.trim();
  if (!text.includes("@")) {
    const username = usernameSchema.safeParse(text);
    return username.success ? findCredentialsByUsername(username.data) : null;
  }
  // the insensitive match is an ILIKE, where "%" and "_" match anything: keep only the exact email (O-004)
  const rows = await prisma().users.findMany({ where: { email: { equals: text, mode: "insensitive" } }, select: credentialColumns, take: 20 });
  const data = rows.find((row) => sameEmail(row.email, text));
  if (!data) return null;
  return { ...toAppUser(data), passwordHash: data.password_hash, failedAttempts: data.failed_attempts };
}

/**
 * After a correct password: reset the failure counter, lift a lock from wrong passwords that this attempt's own
 * count set (reserveLoginAttempt), and stamp the login time. An Admin's lock (the count below the limit) stays.
 */
export async function recordLoginSuccess(id: string): Promise<void> {
  await prisma().$executeRaw`update public.users
     set locked_at = case when failed_attempts >= ${MAX_FAILED_ATTEMPTS}::integer then null else locked_at end,
         failed_attempts = 0,
         last_login_at = now()
   where id = ${id}::uuid`;
}

/**
 * Clears a lock from wrong passwords that has run out (LOCK_MINUTES), so the count starts again from 0 and the
 * next wrong passwords lock it anew. Only a lock at the limit that is old enough is cleared, never an Admin's.
 */
export async function clearExpiredLock(id: string, max: number, since: Date): Promise<void> {
  await prisma().users.updateMany({
    where: { id, locked_at: { lte: since }, failed_attempts: { gte: max } },
    data: { locked_at: null, failed_attempts: 0 },
  });
}

/**
 * Counts a sign-in attempt before its password is checked, in one statement on an open login only, so attempts
 * sent at the same moment cannot all read the old count (Cloudflare audit F-37789b904a): at most `max` attempts
 * reach the password check before the lock. The attempt that reaches `max` sets the lock; when its password is
 * right, recordLoginSuccess lifts it again. Null when the login was already locked (an Admin may have locked it
 * since it was read); otherwise whether this attempt set the lock.
 */
export async function reserveLoginAttempt(id: string, max: number): Promise<{ setLock: boolean } | null> {
  const rows = await prisma().$queryRaw<{ failed_attempts: number }[]>`update public.users
     set failed_attempts = failed_attempts + 1,
         locked_at = case when failed_attempts + 1 >= ${max}::integer then now() else locked_at end
   where id = ${id}::uuid and locked_at is null
  returning failed_attempts`;
  const row = rows[0];
  return row ? { setLock: row.failed_attempts >= max } : null;
}

/**
 * Lifts a lock from wrong passwords (the count at the limit) and starts the count again; an Admin's lock stays.
 * A reset link or a new password from an Admin uses it, so neither turns a lock that ends by itself into a lock
 * that never ends (Cloudflare audit X-134e0878fb).
 */
export async function clearWrongPasswordLock(id: string): Promise<void> {
  await prisma().$transaction([
    prisma().users.updateMany({ where: { id, failed_attempts: { gte: MAX_FAILED_ATTEMPTS } }, data: { locked_at: null, failed_attempts: 0 } }),
    prisma().users.updateMany({ where: { id, locked_at: null }, data: { failed_attempts: 0 } }),
  ]);
}

/** Records an unlock request for a locked user. A second one while the first is open adds nothing. */
/** True when a new request was stored; false when one is already open (unlock_requests_one_open_idx). */
export async function createUnlockRequest(userId: string): Promise<boolean> {
  try {
    await prisma().unlock_requests.create({ data: { user_id: userId } });
    return true;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return false;
  }
}

// ---------------------------------------------------------------- own settings (F9)

export const numberFormats = ["id", "en"] as const;
export type NumberFormat = (typeof numberFormats)[number];

/** What a user can change about themselves in Settings. */
export interface UserSettings {
  displayName: string;
  timezone: string;
  locale: string;
  numberFormat: NumberFormat;
  email: string | null;
  receiveEmail: boolean;
  receivePush: boolean;
  instantPush: boolean;
  todoPush: boolean;
}

export async function findUserSettings(id: string): Promise<UserSettings | null> {
  const data = await prisma().users.findUnique({
    where: { id },
    select: { display_name: true, timezone: true, locale: true, number_format: true, email: true, receive_email: true, receive_push: true, instant_push: true, todo_push: true },
  });
  if (!data) return null;
  return {
    displayName: data.display_name,
    timezone: data.timezone,
    locale: data.locale,
    numberFormat: data.number_format as NumberFormat,
    email: data.email,
    receiveEmail: data.receive_email,
    receivePush: data.receive_push,
    instantPush: data.instant_push,
    todoPush: data.todo_push,
  };
}

export async function updateProfile(
  id: string,
  profile: Pick<UserSettings, "displayName" | "timezone" | "locale" | "numberFormat">,
): Promise<void> {
  await prisma().users.update({
    where: { id },
    data: { display_name: profile.displayName, timezone: profile.timezone, locale: profile.locale, number_format: profile.numberFormat },
  });
}

/** Thrown when the email is already used by another login (users_email_key). */
export class EmailTakenError extends Error {
  constructor() {
    super("email already in use");
    this.name = "EmailTakenError";
  }
}

/**
 * A reset link already sent to the old address stops working when the address changes, so whoever holds the old mailbox
 * cannot use it after the login moved to a safe one (Cloudflare audit X-b675724514). Done before the change: a failed
 * change then only costs a new link.
 */
async function cancelResetLinksIfEmailChanges(id: string, email: string | null): Promise<void> {
  const current = await prisma().users.findUnique({ where: { id }, select: { email: true } });
  if (!current || (current.email ?? "").trim().toLowerCase() === (email ?? "").trim().toLowerCase()) return;
  await prisma().password_reset_tokens.updateMany({ where: { user_id: id, used_at: null }, data: { used_at: new Date() } });
}

export async function updateAlerts(
  id: string,
  alerts: Pick<UserSettings, "email" | "receiveEmail" | "receivePush" | "instantPush" | "todoPush">,
): Promise<void> {
  await cancelResetLinksIfEmailChanges(id, alerts.email);
  try {
    await prisma().users.update({
      where: { id },
      data: {
        email: alerts.email,
        receive_email: alerts.receiveEmail,
        receive_push: alerts.receivePush,
        instant_push: alerts.instantPush,
        todo_push: alerts.todoPush,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new EmailTakenError();
    throw error;
  }
}

/** The member's own password hash and wrong-password count, for checking the current password in Settings. */
export async function findOwnCredentials(id: string): Promise<{ passwordHash: string; failedAttempts: number } | null> {
  const data = await prisma().users.findUnique({ where: { id }, select: { password_hash: true, failed_attempts: true } });
  return data ? { passwordHash: data.password_hash, failedAttempts: data.failed_attempts } : null;
}

/** After a right current password in Settings: the count starts again and a lock this check set is lifted; no sign-in is stamped. */
export async function clearFailedAttempts(id: string): Promise<void> {
  await prisma().$executeRaw`update public.users
     set locked_at = case when failed_attempts >= ${MAX_FAILED_ATTEMPTS}::integer then null else locked_at end,
         failed_attempts = 0
   where id = ${id}::uuid`;
}

export async function findPasswordHash(id: string): Promise<string | null> {
  const data = await prisma().users.findUnique({ where: { id }, select: { password_hash: true } });
  return data?.password_hash ?? null;
}

/**
 * Raises session_version, which ends every session made before (Q78), and sets a new password hash
 * when given. Only applies if the version is still `fromVersion`. Returns the new version, or null
 * when another change won the race.
 */
export async function raiseSessionVersion(
  id: string,
  fromVersion: number,
  passwordHash?: string,
): Promise<number | null> {
  const next = fromVersion + 1;
  const { count } = await prisma().users.updateMany({
    where: { id, session_version: fromVersion },
    data: { session_version: next, ...(passwordHash ? { password_hash: passwordHash } : {}) },
  });
  return count > 0 ? next : null;
}

/** Turns a Developer's debug mode on or off. */
export async function setDebugMode(id: string, on: boolean): Promise<void> {
  await prisma().users.update({ where: { id }, data: { debug_mode: on } });
}

// ---------------------------------------------------------------- members (F8, Admin)

/** A login as the Members screen shows it. */
export interface Member {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  receiveEmail: boolean;
  locked: boolean;
  failedAttempts: number;
  lastLoginAt: string | null;
  createdAt: string;
  /** An open "Request unlock" from the login page. */
  unlockRequested: boolean;
}

export async function listMembers(): Promise<Member[]> {
  const [users, requests] = await Promise.all([
    prisma().users.findMany({
      select: {
        id: true,
        username: true,
        display_name: true,
        role: true,
        person: true,
        email: true,
        receive_email: true,
        locked_at: true,
        failed_attempts: true,
        last_login_at: true,
        created_at: true,
      },
      orderBy: { created_at: "asc" },
    }),
    prisma().unlock_requests.findMany({ where: { handled_at: null }, select: { user_id: true } }),
  ]);
  const open = new Set(requests.map((r) => r.user_id));
  return users.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role as Role,
    person: row.person as LoginPerson | null,
    email: row.email,
    receiveEmail: row.receive_email,
    locked: lockedNow(row.locked_at, row.failed_attempts),
    failedAttempts: row.failed_attempts,
    lastLoginAt: row.last_login_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    unlockRequested: open.has(row.id),
  }));
}

/** Thrown when the username is already taken (users_username_key). */
export class UsernameTakenError extends Error {
  constructor() {
    super("username already in use");
    this.name = "UsernameTakenError";
  }
}

function uniqueViolation(error: unknown): unknown {
  if (!isUniqueViolation(error)) return error;
  return isUniqueViolation(error, "email") ? new EmailTakenError() : new UsernameTakenError();
}

export async function insertMember(member: {
  username: string;
  displayName: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  passwordHash: string;
}): Promise<string> {
  try {
    const data = await prisma().users.create({
      data: {
        username: member.username,
        display_name: member.displayName,
        role: member.role,
        person: member.person,
        email: member.email,
        receive_email: Boolean(member.email),
        password_hash: member.passwordHash,
      },
      select: { id: true },
    });
    return data.id;
  } catch (error) {
    throw uniqueViolation(error);
  }
}

/** Changes a login's details. A changed role also raises session_version, so the new role applies at once. */
export async function updateMember(
  id: string,
  changes: { displayName: string; role: Role; person: LoginPerson | null; email: string | null; receiveEmail: boolean },
  roleChanged: boolean,
): Promise<void> {
  const update: { display_name: string; role: Role; person: LoginPerson | null; email: string | null; receive_email: boolean; session_version?: number } = {
    display_name: changes.displayName,
    role: changes.role,
    person: changes.person,
    email: changes.email,
    receive_email: changes.receiveEmail && changes.email !== null,
  };
  if (roleChanged) {
    const data = await prisma().users.findUniqueOrThrow({ where: { id }, select: { session_version: true } });
    update.session_version = data.session_version + 1;
  }
  await cancelResetLinksIfEmailChanges(id, changes.email);
  try {
    await prisma().users.update({ where: { id }, data: update });
  } catch (error) {
    throw uniqueViolation(error);
  }
  // the raised version ended them: the list says so too
  if (roleChanged) await revokeSessions(id);
}

/** Locks a login now and ends its sessions. */
export async function lockMember(id: string): Promise<void> {
  // the count back to 0 marks the lock as an Admin's: it does not end by itself (audit S4, auth.rules lockedNow)
  await prisma().users.update({ where: { id }, data: { locked_at: new Date(), failed_attempts: 0 } });
  await endMemberSessions(id);
}

/** Unlocks a login, resets its failure count and closes its open unlock requests. */
export async function unlockMember(id: string, handledBy: string): Promise<void> {
  await prisma().$transaction([
    prisma().users.update({ where: { id }, data: { locked_at: null, failed_attempts: 0 } }),
    prisma().unlock_requests.updateMany({ where: { user_id: id, handled_at: null }, data: { handled_by: handledBy, handled_at: new Date() } }),
  ]);
}

/** A new password set by an Admin: ends the login's sessions and clears a lock from failed attempts. */
export async function setMemberPassword(id: string, passwordHash: string): Promise<void> {
  await clearWrongPasswordLock(id);
  await prisma().users.update({ where: { id }, data: { password_hash: passwordHash } });
  await endMemberSessions(id);
}

/** Ends every session of a login (Q78): raises session_version, retrying once if another change won. Its
 * devices also stop getting push notices (a lost phone), and its API keys and connected AI apps stop working. */
export async function endMemberSessions(id: string): Promise<void> {
  await revokeSessions(id);
  await revokeAppAccess(id);
  await prisma().push_subscriptions.deleteMany({ where: { user_id: id } });
  for (let attempt = 0; attempt < 2; attempt++) {
    const data = await prisma().users.findUniqueOrThrow({ where: { id }, select: { session_version: true } });
    if ((await raiseSessionVersion(id, data.session_version)) !== null) return;
  }
}
