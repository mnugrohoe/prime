import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-token";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

// requireSession() redirects dead sessions here because pages cannot delete cookies (Q78).
export function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("locale") ?? undefined;
  const locale = hasLocale(param) ? param : defaultLocale;
  const response = NextResponse.redirect(new URL(localizePath(locale, "/login"), request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
