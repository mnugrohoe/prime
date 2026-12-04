import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale, localizePath, type Locale } from "@/lib/i18n/config";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { HOME_PATH, isPublicPath } from "@/features/auth/auth.rules";

// 1. Locale routing (Q20): every route lives under app/[locale]. The default locale
//    has no URL prefix, so /dashboard is rewritten to /en/dashboard, and a typed
//    /en/dashboard is redirected to /dashboard. Other locales pass through.
// 2. Auth (F5): an optimistic check of the cookie signature only, no database, since
//    the proxy runs on every request including prefetches. The real check (session
//    version, lock) runs in features/auth on the server (docs/11-AUTH-SECURITY.md).
//    No session on a private page: go to login with ?next=. A session on a public
//    page such as /login: go to the dashboard.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const segment = pathname.split("/")[1];

  if (segment === defaultLocale) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(defaultLocale.length + 1) || "/";
    return NextResponse.redirect(url);
  }

  const locale: Locale = hasLocale(segment) ? segment : defaultLocale;
  const path = hasLocale(segment) ? pathname.slice(segment.length + 1) || "/" : pathname;

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (isPublicPath(path)) {
    if (session) return NextResponse.redirect(new URL(localizePath(locale, HOME_PATH), request.url));
  } else if (!session) {
    const login = new URL(localizePath(locale, "/login"), request.url);
    if (path !== "/") login.searchParams.set("next", path + search);
    const response = NextResponse.redirect(login);
    if (token) response.cookies.delete(SESSION_COOKIE); // expired or tampered
    return response;
  }

  if (hasLocale(segment)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip API routes, Next.js internals and files with an extension (public/).
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
