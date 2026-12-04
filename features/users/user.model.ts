import "server-only";
import { z } from "zod";
import { supabase } from "@/lib/supabase";

// Credentials stay in Supabase, never the spreadsheet (Q5); password_hash never leaves users and auth.

export const roles = ["ADMIN", "MEMBER"] as const;
export const loginPersons = ["Suami", "Istri", "Kids"] as const;

export type Role = (typeof roles)[number];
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
  "id, username, display_name, role, person, email, timezone, locale, session_version, locked_at";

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
