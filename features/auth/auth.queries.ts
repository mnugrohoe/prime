import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSessionCookie } from "@/lib/session";
import { localizePath } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/dictionaries";
import { findUserById, type AppUser } from "@/features/users";
import { sessionStillValid } from "./auth.rules";
import { canAccess, type Access } from "@/lib/roles";
import { apiUser } from "@/lib/api-context";

// The real session check (the proxy only verifies the signature): one Supabase read per request.

/** The signed-in user, narrow and safe to pass to the client. */
export interface CurrentUser {
  id: string;
  name: string;
  role: AppUser["role"];
  person: AppUser["person"];
  timezone: string;
  locale: string;
  /** True only for a Developer who turned debug mode on. */
  debugMode: boolean;
}

/** Null for a missing, bad or expired token, a deleted or locked user, or a raised session_version (Q78). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // a REST API request: the key's user, already checked (features/api/api.handler.ts)
  const fromKey = apiUser();
  if (fromKey) return fromKey as CurrentUser;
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
    debugMode: user.role === "DEVELOPER" && user.debugMode,
  };
});

/** Path of the route that clears a dead cookie and opens the login page. */
async function signOutPath(): Promise<string> {
  return `/api/auth/signout?locale=${await getLocale()}`;
}

/** A dead session goes through the sign-out route, because a page cannot delete cookies. */
export async function requireSession(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(await signOutPath());
  return user;
}

/** For pages and actions of a given access; anyone below it is sent to the dashboard. */
export async function requireAccess(access: Access): Promise<CurrentUser> {
  const user = await requireSession();
  if (!canAccess(user.role, access)) redirect(localizePath(await getLocale(), "/dashboard"));
  return user;
}

/** For Admin pages: Admins and Developers. */
export function requireAdmin(): Promise<CurrentUser> {
  return requireAccess("admin");
}

/** For Developer pages: the design draft, Settings → Developer. */
export function requireDeveloper(): Promise<CurrentUser> {
  return requireAccess("developer");
}
