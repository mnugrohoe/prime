"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, deleteSession } from "@/lib/session";
import { defaultLocale, hasLocale, localizePath, type Locale } from "@/lib/i18n/config";
import { findCredentialsByUsername, recordLoginSuccess, usernameSchema } from "@/features/users";
import { safeNextPath } from "./auth.rules";

// Login and logout (step F5, docs/05-API.md "auth"). Lockout counting and the
// unlock request come in F6; an account an Admin has locked is refused here already.

export type LoginError = "INVALID_CREDENTIALS" | "LOCKED" | "STORAGE";

/** State of the login form between submissions. The password is never sent back. */
export type LoginState = { error: LoginError; username: string } | null;

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(200),
});

// A real bcrypt hash of a random string. An unknown username is compared against it,
// so the answer takes as long as for a real user and does not reveal which names exist.
const PLACEHOLDER_HASH = "$2b$12$0AZxme1Mea109jeX62dDy..I.hsY1OrQLjXmz9w2Dvvvv/ZgjxdpW";

function localeFrom(value: FormDataEntryValue | null): Locale {
  const v = typeof value === "string" ? value : undefined;
  return hasLocale(v) ? v : defaultLocale;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawUsername = String(formData.get("username") ?? "").slice(0, 64);
  const parsed = loginSchema.safeParse({ username: rawUsername, password: formData.get("password") });
  // a malformed username or an empty password gets the same generic answer (10: 3.1 #1)
  if (!parsed.success) return { error: "INVALID_CREDENTIALS", username: rawUsername };
  const { username, password } = parsed.data;

  let user: Awaited<ReturnType<typeof findCredentialsByUsername>>;
  try {
    user = await findCredentialsByUsername(username);
  } catch (error) {
    console.error(`[auth] login lookup failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }

  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? PLACEHOLDER_HASH);
  if (!user) return { error: "INVALID_CREDENTIALS", username };
  if (user.locked) return { error: "LOCKED", username };
  if (!passwordOk) return { error: "INVALID_CREDENTIALS", username };

  try {
    await recordLoginSuccess(user.id);
  } catch (error) {
    console.error(`[auth] login stamp failed: ${error instanceof Error ? error.message : String(error)}`);
    return { error: "STORAGE", username };
  }

  await createSession({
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

export async function logout(formData: FormData): Promise<void> {
  await deleteSession();
  redirect(localizePath(localeFrom(formData.get("locale")), "/login"));
}
