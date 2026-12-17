"use server";

import { after } from "next/server";
import { pushUnlockRequest } from "./unlock-push";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, deleteSession, readSessionCookie } from "@/lib/session";
import { revokeSessions, startSession } from "@/lib/sessions";
import { originOf } from "@/lib/session-info.rules";
import { headers } from "next/headers";
import { defaultLocale, hasLocale, localizePath, type Locale } from "@/lib/i18n/config";
import {
  createUnlockRequest,
  findCredentialsByLogin,
  clearExpiredLock,
  recordLoginSuccess,
  reserveLoginAttempt,
} from "@/features/users";
import { LOCK_MINUTES, MAX_FAILED_ATTEMPTS, safeNextPath } from "./auth.rules";
import { emailUnlockRequest } from "./reset-email";

// Lockout (F6, docs/11-AUTH-SECURITY.md §4): 5 wrong passwords in a row lock the account for 15 minutes
// (audit S4, 2026-12-17; an Admin's lock stays until lifted), a correct one
// resets the count. A locked user can ask for an unlock, and every Admin with an email hears of it (Q79).
// Each attempt is counted before its password is checked, so attempts sent at once cannot pass the limit, and a
// lock from wrong passwords only holds back password sign-in: sessions, keys and apps go on (Cloudflare audit).

export type LoginError = "INVALID_CREDENTIALS" | "LOCKED" | "STORAGE";

/** State of the login form between submissions. The password is never sent back. */
export type LoginState = { error: LoginError; username: string } | null;

// the field takes a username or an email (owner 2026-12-06); findCredentialsByLogin tells them apart
const loginSchema = z.object({
  username: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

// Unknown usernames are compared against this hash so timing does not reveal which names exist.
const PLACEHOLDER_HASH = "$2b$12$0AZxme1Mea109jeX62dDy..I.hsY1OrQLjXmz9w2Dvvvv/ZgjxdpW";

function localeFrom(value: FormDataEntryValue | null): Locale {
  const v = typeof value === "string" ? value : undefined;
  return hasLocale(v) ? v : defaultLocale;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawUsername = String(formData.get("username") ?? "").slice(0, 200);
  const parsed = loginSchema.safeParse({ username: rawUsername, password: formData.get("password") });
  // a malformed username or an empty password gets the same generic answer (10: 3.1 #1)
  if (!parsed.success) return { error: "INVALID_CREDENTIALS", username: rawUsername };
  const { username, password } = parsed.data;

  let user: Awaited<ReturnType<typeof findCredentialsByLogin>>;
  try {
    user = await findCredentialsByLogin(username);
  } catch (error) {
    console.error(`[auth] login lookup failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }

  if (!user) {
    // the same work as a real check, so timing does not reveal which names exist
    await bcrypt.compare(password, PLACEHOLDER_HASH);
    return { error: "INVALID_CREDENTIALS", username };
  }
  let reserved: Awaited<ReturnType<typeof reserveLoginAttempt>>;
  try {
    // a lock from wrong passwords that has run out: the count starts again (audit S4)
    if (user.failedAttempts >= MAX_FAILED_ATTEMPTS) await clearExpiredLock(user.id, MAX_FAILED_ATTEMPTS, new Date(Date.now() - LOCK_MINUTES * 60_000));
    // counted before the check, in one statement: parallel attempts cannot all read the old count (F-37789b904a)
    reserved = user.locked ? null : await reserveLoginAttempt(user.id, MAX_FAILED_ATTEMPTS);
  } catch (error) {
    console.error(`[auth] failed-login count failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }
  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!reserved) return { error: "LOCKED", username };
  if (!passwordOk) return { error: reserved.setLock ? "LOCKED" : "INVALID_CREDENTIALS", username };

  try {
    await recordLoginSuccess(user.id);
  } catch (error) {
    console.error(`[auth] login stamp failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }

  let sid: string;
  try {
    sid = await startSession(user.id, originOf(await headers()));
  } catch (error) {
    console.error(`[auth] session start failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }

  await createSession({
    sid,
    userId: user.id,
    role: user.role,
    person: user.person,
    timezone: user.timezone,
    locale: user.locale,
    sessionVersion: user.sessionVersion,
  });

  const locale = hasLocale(user.locale) ? user.locale : localeFrom(formData.get("locale"));
  redirect(localizePath(locale, safeNextPath(formData.get("next"))));
}

/** State of the unlock request form: sent (always, whether or not the account exists) or a storage error. */
export type UnlockState = "SENT" | "STORAGE" | null;

export async function requestUnlock(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const login = String(formData.get("username") ?? "").trim().slice(0, 200);
  // the same answer for unknown, unlocked or malformed names, so the form cannot probe accounts
  if (!login) return "SENT";
  try {
    const user = await findCredentialsByLogin(login);
    // the Admins hear of a request once; asking again while it is open sends nothing more (audit S4)
    if (user?.locked && (await createUnlockRequest(user.id))) {
      // a failed email is logged by sendEmail; the request itself is stored and shows in Members. Sent after the answer, so the
      // answer takes no longer for a locked login than for any other (Cloudflare audit F-a9bddca892)
      const username = user.username;
      after(() => emailUnlockRequest(username));
      after(pushUnlockRequest);
    }
  } catch (error) {
    console.error(`[auth] unlock request failed: ${error instanceof Error ? error.message : String(error)}`);
    return "STORAGE";
  }
  return "SENT";
}

export async function logout(formData: FormData): Promise<void> {
  const session = await readSessionCookie();
  // the cookie goes either way; a row left behind expires on its own
  if (session) await revokeSessions(session.userId, { id: session.sid }).catch(() => false);
  await deleteSession();
  redirect(localizePath(localeFrom(formData.get("locale")), "/login"));
}
