import "server-only";
import { z } from "zod";
import { supabase } from "@/lib/supabase";

// The `users` table in Supabase (docs/04-DATABASE.md section 4). Credentials never
// go into the spreadsheet (Q5). password_hash is read only by the login check and
// never leaves this feature and auth.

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
