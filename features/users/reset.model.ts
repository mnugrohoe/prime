import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { supabase } from "@/lib/supabase";
import { endMemberSessions } from "./user.model";

// Password reset tokens (F7, docs/11-AUTH-SECURITY.md §5): 32 random bytes in the link, only their
// SHA-256 stored, single use, valid for 60 minutes. Unlock emails go to every Admin and Developer.

export const RESET_MINUTES = 60;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** The login that owns this email, if it is not locked out by an Admin lock alone. */
export async function findUserByEmail(email: string): Promise<{ id: string; displayName: string; locale: string } | null> {
  const { data, error } = await supabase()
    .from("users")
    .select("id, display_name, locale")
    .ilike("email", email.replace(/[\\%_]/g, (c) => `\\${c}`))
    .maybeSingle<{ id: string; display_name: string; locale: string }>();
  if (error) throw error;
  return data ? { id: data.id, displayName: data.display_name, locale: data.locale } : null;
}

/** A user's email and name, for an Admin's "send reset email". */
export async function findEmailOf(id: string): Promise<{ email: string | null; displayName: string; locale: string } | null> {
  const { data, error } = await supabase()
    .from("users")
    .select("email, display_name, locale")
    .eq("id", id)
    .maybeSingle<{ email: string | null; display_name: string; locale: string }>();
  if (error) throw error;
  return data ? { email: data.email, displayName: data.display_name, locale: data.locale } : null;
}

/** Admins and Developers with an email and email alerts allowed, for the unlock request email (Q79). */
export async function listManagerEmails(): Promise<{ id: string; email: string; locale: string }[]> {
  const { data, error } = await supabase()
    .from("users")
    .select("id, email, locale")
    .in("role", ["ADMIN", "DEVELOPER"])
    .is("locked_at", null)
    .not("email", "is", null)
    .returns<{ id: string; email: string; locale: string }[]>();
  if (error) throw error;
  return data ?? [];
}

/** A new token for the user; older unused ones stop working. Returns the token for the link only. */
export async function createResetToken(userId: string): Promise<string> {
  const db = supabase();
  const { error: oldError } = await db
    .from("password_reset_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);
  if (oldError) throw oldError;
  const token = randomBytes(32).toString("base64url");
  const { error } = await db.from("password_reset_tokens").insert({
    user_id: userId,
    token_hash: hash(token),
    expires_at: new Date(Date.now() + RESET_MINUTES * 60_000).toISOString(),
  });
  if (error) throw error;
  return token;
}

/** True when the token is unused and not expired; reading it does not use it up. */
export async function isResetTokenValid(token: string): Promise<boolean> {
  const { data, error } = await supabase()
    .from("password_reset_tokens")
    .select("id")
    .eq("token_hash", hash(token))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

/**
 * Uses the token and sets the new password in one go: the token is marked used first, with a filter
 * on `used_at is null`, so two submits of one link cannot both win. Ends every session (Q78).
 * False when the token is unknown, used or expired.
 */
export async function resetPasswordWithToken(token: string, passwordHash: string): Promise<boolean> {
  const db = supabase();
  const { data, error } = await db
    .from("password_reset_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token_hash", hash(token))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("user_id")
    .maybeSingle<{ user_id: string }>();
  if (error) throw error;
  if (!data) return false;
  const { error: updateError } = await db
    .from("users")
    .update({ password_hash: passwordHash, failed_attempts: 0 })
    .eq("id", data.user_id);
  if (updateError) throw updateError;
  await endMemberSessions(data.user_id);
  return true;
}
