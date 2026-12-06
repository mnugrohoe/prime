import "server-only";
import { z } from "zod";
import { supabase } from "@/lib/supabase";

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
  locked: boolean;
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

const columns =
  "id, username, display_name, role, person, email, timezone, locale, session_version, locked_at, debug_mode";

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  timezone: string;
  locale: string;
  session_version: number;
  locked_at: string | null;
  debug_mode: boolean;
}

function toAppUser(row: UserRow): AppUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    person: row.person,
    email: row.email,
    timezone: row.timezone,
    locale: row.locale,
    sessionVersion: row.session_version,
    locked: row.locked_at !== null,
    debugMode: row.debug_mode,
  };
}

export async function findUserById(id: string): Promise<AppUser | null> {
  const { data, error } = await supabase().from("users").select(columns).eq("id", id).maybeSingle<UserRow>();
  if (error) throw error;
  return data ? toAppUser(data) : null;
}

export async function findCredentialsByUsername(username: string): Promise<UserCredentials | null> {
  const { data, error } = await supabase()
    .from("users")
    .select(`${columns}, password_hash, failed_attempts`)
    .eq("username", username)
    .maybeSingle<UserRow & { password_hash: string; failed_attempts: number }>();
  if (error) throw error;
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
  const { data, error } = await supabase()
    .from("users")
    .select(`${columns}, password_hash, failed_attempts`)
    .ilike("email", text.replace(/[\\%_]/g, (c) => `\\${c}`))
    .maybeSingle<UserRow & { password_hash: string; failed_attempts: number }>();
  if (error) throw error;
  if (!data) return null;
  return { ...toAppUser(data), passwordHash: data.password_hash, failedAttempts: data.failed_attempts };
}

/** After a correct password: reset the failure counter and stamp the login time. */
export async function recordLoginSuccess(id: string): Promise<void> {
  const { error } = await supabase()
    .from("users")
    .update({ failed_attempts: 0, last_login_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** After a wrong password: count it in the database and lock at `max` (migration 0005). True when now locked. */
export async function recordLoginFailure(id: string, max: number): Promise<boolean> {
  const { data, error } = await supabase().rpc("record_login_failure", { p_user_id: id, p_max: max });
  if (error) throw error;
  return data === true;
}

/** Records an unlock request for a locked user. A second one while the first is open adds nothing. */
export async function createUnlockRequest(userId: string): Promise<void> {
  const { error } = await supabase().from("unlock_requests").insert({ user_id: userId });
  // 23505: the open request already exists (unlock_requests_one_open_idx)
  if (error && error.code !== "23505") throw error;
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

interface UserSettingsRow {
  display_name: string;
  timezone: string;
  locale: string;
  number_format: NumberFormat;
  email: string | null;
  receive_email: boolean;
  receive_push: boolean;
  instant_push: boolean;
  todo_push: boolean;
}

export async function findUserSettings(id: string): Promise<UserSettings | null> {
  const { data, error } = await supabase()
    .from("users")
    .select("display_name, timezone, locale, number_format, email, receive_email, receive_push, instant_push, todo_push")
    .eq("id", id)
    .maybeSingle<UserSettingsRow>();
  if (error) throw error;
  if (!data) return null;
  return {
    displayName: data.display_name,
    timezone: data.timezone,
    locale: data.locale,
    numberFormat: data.number_format,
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
  const { error } = await supabase()
    .from("users")
    .update({
      display_name: profile.displayName,
      timezone: profile.timezone,
      locale: profile.locale,
      number_format: profile.numberFormat,
    })
    .eq("id", id);
  if (error) throw error;
}

/** Thrown when the email is already used by another login (users_email_key). */
export class EmailTakenError extends Error {
  constructor() {
    super("email already in use");
    this.name = "EmailTakenError";
  }
}

export async function updateAlerts(
  id: string,
  alerts: Pick<UserSettings, "email" | "receiveEmail" | "receivePush" | "instantPush" | "todoPush">,
): Promise<void> {
  const { error } = await supabase()
    .from("users")
    .update({
      email: alerts.email,
      receive_email: alerts.receiveEmail,
      receive_push: alerts.receivePush,
      instant_push: alerts.instantPush,
      todo_push: alerts.todoPush,
    })
    .eq("id", id);
  if (error?.code === "23505") throw new EmailTakenError();
  if (error) throw error;
}

export async function findPasswordHash(id: string): Promise<string | null> {
  const { data, error } = await supabase()
    .from("users")
    .select("password_hash")
    .eq("id", id)
    .maybeSingle<{ password_hash: string }>();
  if (error) throw error;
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
  const { data, error } = await supabase()
    .from("users")
    .update({ session_version: next, ...(passwordHash ? { password_hash: passwordHash } : {}) })
    .eq("id", id)
    .eq("session_version", fromVersion)
    .select("id");
  if (error) throw error;
  return data && data.length > 0 ? next : null;
}

/** Turns a Developer's debug mode on or off. */
export async function setDebugMode(id: string, on: boolean): Promise<void> {
  const { error } = await supabase().from("users").update({ debug_mode: on }).eq("id", id);
  if (error) throw error;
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

interface MemberRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  receive_email: boolean;
  locked_at: string | null;
  failed_attempts: number;
  last_login_at: string | null;
  created_at: string;
}

export async function listMembers(): Promise<Member[]> {
  const [users, requests] = await Promise.all([
    supabase()
      .from("users")
      .select("id, username, display_name, role, person, email, receive_email, locked_at, failed_attempts, last_login_at, created_at")
      .order("created_at", { ascending: true })
      .returns<MemberRow[]>(),
    supabase().from("unlock_requests").select("user_id").is("handled_at", null).returns<{ user_id: string }[]>(),
  ]);
  if (users.error) throw users.error;
  if (requests.error) throw requests.error;
  const open = new Set((requests.data ?? []).map((r) => r.user_id));
  return (users.data ?? []).map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    person: row.person,
    email: row.email,
    receiveEmail: row.receive_email,
    locked: row.locked_at !== null,
    failedAttempts: row.failed_attempts,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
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

function uniqueViolation(error: { code?: string; message?: string }): Error {
  if (error.code === "23505") return error.message?.includes("email") ? new EmailTakenError() : new UsernameTakenError();
  return error as Error;
}

export async function insertMember(member: {
  username: string;
  displayName: string;
  role: Role;
  person: LoginPerson | null;
  email: string | null;
  passwordHash: string;
}): Promise<string> {
  const { data, error } = await supabase()
    .from("users")
    .insert({
      username: member.username,
      display_name: member.displayName,
      role: member.role,
      person: member.person,
      email: member.email,
      receive_email: Boolean(member.email),
      password_hash: member.passwordHash,
    })
    .select("id")
    .single<{ id: string }>();
  if (error) throw uniqueViolation(error);
  return data.id;
}

/** Changes a login's details. A changed role also raises session_version, so the new role applies at once. */
export async function updateMember(
  id: string,
  changes: { displayName: string; role: Role; person: LoginPerson | null; email: string | null; receiveEmail: boolean },
  roleChanged: boolean,
): Promise<void> {
  const update: Record<string, unknown> = {
    display_name: changes.displayName,
    role: changes.role,
    person: changes.person,
    email: changes.email,
    receive_email: changes.receiveEmail && changes.email !== null,
  };
  if (roleChanged) {
    const { data, error } = await supabase().from("users").select("session_version").eq("id", id).single<{ session_version: number }>();
    if (error) throw error;
    update.session_version = data.session_version + 1;
  }
  const { error } = await supabase().from("users").update(update).eq("id", id);
  if (error) throw uniqueViolation(error);
}

/** Locks a login now and ends its sessions. */
export async function lockMember(id: string): Promise<void> {
  const { error } = await supabase().from("users").update({ locked_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  await endMemberSessions(id);
}

/** Unlocks a login, resets its failure count and closes its open unlock requests. */
export async function unlockMember(id: string, handledBy: string): Promise<void> {
  const { error } = await supabase().from("users").update({ locked_at: null, failed_attempts: 0 }).eq("id", id);
  if (error) throw error;
  const { error: requestError } = await supabase()
    .from("unlock_requests")
    .update({ handled_by: handledBy, handled_at: new Date().toISOString() })
    .eq("user_id", id)
    .is("handled_at", null);
  if (requestError) throw requestError;
}

/** A new password set by an Admin: ends the login's sessions and clears a lock from failed attempts. */
export async function setMemberPassword(id: string, passwordHash: string): Promise<void> {
  const { error } = await supabase().from("users").update({ password_hash: passwordHash, failed_attempts: 0 }).eq("id", id);
  if (error) throw error;
  await endMemberSessions(id);
}

/** Ends every session of a login (Q78): raises session_version, retrying once if another change won. */
export async function endMemberSessions(id: string): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase().from("users").select("session_version").eq("id", id).single<{ session_version: number }>();
    if (error) throw error;
    if ((await raiseSessionVersion(id, data.session_version)) !== null) return;
  }
}
