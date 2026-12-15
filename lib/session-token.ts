import { SignJWT, jwtVerify } from "jose";
import { toRole, type Role } from "./roles";

// No "server-only" import: proxy.ts uses this file outside the React server environment.

export const SESSION_COOKIE = "prime_session";
export const SESSION_DAYS = 30;
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60; // seconds

/** What the cookie carries. Never a password, email or other personal data. */
export interface SessionPayload {
  /** users.id */
  userId: string;
  role: Role;
  /** Default Person of the login; null for an admin without one. */
  person: "Suami" | "Istri" | "Kids" | null;
  timezone: string;
  locale: string;
  /** users.session_version when the session was made. A higher value in Supabase ends it (Q78). */
  sessionVersion: number;
  /** `sessions.id`, this device's row. A token without one (made before the session manager) is refused. */
  sid: string;
}

let key: Uint8Array | undefined;

function secret(): Uint8Array {
  if (!key) {
    const value = process.env.AUTH_SECRET;
    if (!value || value.length < 32) {
      throw new Error("AUTH_SECRET is missing or shorter than 32 characters");
    }
    key = new TextEncoder().encode(value);
  }
  return key;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

/** The payload of a valid, unexpired token, or null. Never throws on a bad token. */
export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const p = payload as Partial<SessionPayload>;
    if (typeof p.userId !== "string" || typeof p.sessionVersion !== "number" || typeof p.sid !== "string") return null;
    return {
      userId: p.userId,
      role: toRole(p.role),
      person: p.person ?? null,
      timezone: p.timezone ?? "Asia/Jakarta",
      locale: p.locale ?? "en",
      sessionVersion: p.sessionVersion,
      sid: p.sid,
    };
  } catch {
    return null;
  }
}
