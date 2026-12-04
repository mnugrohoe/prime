import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-token";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

// Clears a session that is no longer valid (raised session_version, locked or
// deleted user, Q78) and opens the login page. Pages cannot set cookies, so
// requireSession() redirects here. Signing out on purpose uses the logout action.
export function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("locale") ?? undefined;
  const locale = hasLocale(param) ? param : defaultLocale;
  const response = NextResponse.redirect(new URL(localizePath(locale, "/login"), request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
