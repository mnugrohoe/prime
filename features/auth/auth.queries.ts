import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSessionCookie } from "@/lib/session";
import { localizePath } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/dictionaries";
import { findUserById, type AppUser } from "@/features/users";
import { sessionStillValid } from "./auth.rules";

// The data access layer for "who is signed in". The proxy only checks the cookie
// signature; this is the real check, close to the data, on every request that
// needs the user. One small Supabase read, shared by everything in the request.

/** The signed-in user, narrow and safe to pass to the client. */
export interface CurrentUser {
  id: string;
  name: string;
  role: AppUser["role"];
  person: AppUser["person"];
  timezone: string;
  locale: string;
}

/**
 * The signed-in user, or null when there is no valid session: no cookie, a bad or
 * expired token, a deleted or locked user, or a raised session_version (Q78).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSessionCookie();
  if (!session) return null;
  const user = await findUserById(session.userId);
  if (!user || !sessionStillValid(session.sessionVersion, user.sessionVersion, user.locked)) return null;
  return {
    id: user.id,
    name: user.displayName,
    role: user.role,
    person: user.person,
    timezone: user.timezone,
    locale: user.locale,
  };
});

/** Path of the route that clears a dead cookie and opens the login page. */
async function signOutPath(): Promise<string> {
  return `/api/auth/signout?locale=${await getLocale()}`;
}

/**
 * For pages and layouts: the signed-in user, or a redirect. A dead session goes
 * through the sign-out route so its cookie is removed (a page cannot set cookies).
 */
export async function requireSession(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(await signOutPath());
  return user;
}

/** For Admin-only pages: members are sent to the dashboard. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireSession();
  if (user.role !== "ADMIN") redirect(localizePath(await getLocale(), "/dashboard"));
  return user;
}
