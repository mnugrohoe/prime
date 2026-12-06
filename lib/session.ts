import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  signSession,
  verifySessionToken,
  type SessionPayload,
} from "./session-token";

// Cookie only; the check against Supabase (session_version, lock) lives in features/auth.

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
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // the token check reads the clock (expiry): at request time only. A link's prefetch otherwise
  // prerenders the page with the cookie, hits `new Date()` in jwtVerify and aborts the Supabase read.
  await io();
  return verifySessionToken(token);
}
