import "server-only";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  signSession,
  verifySessionToken,
  type SessionPayload,
} from "./session-token";

// Session cookie helpers for server code. Checking the session against Supabase
// (session_version, lock) lives in features/auth, which owns that rule.

export type { SessionPayload };

/** Signs a new 30-day session and sets it as an HttpOnly cookie. Actions and route handlers only. */
export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/** Removes the session cookie. Actions and route handlers only. */
export async function deleteSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed payload from the cookie, unchecked against the database. */
export async function readSessionCookie(): Promise<SessionPayload | null> {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}
