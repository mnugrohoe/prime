import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale, localizePath, type Locale } from "@/lib/i18n/config";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { HOME_PATH, isOpenPath, isPublicPath } from "@/features/auth/auth.rules";

// Default locale has no URL prefix (Q20). Auth here checks the cookie signature only,
// since it runs on every prefetch; session_version and lock are checked in features/auth.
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

  if (isOpenPath(path)) {
    // the page checks the session against the database and signs the member in itself (OAuth consent)
  } else if (isPublicPath(path)) {
    if (session) return NextResponse.redirect(new URL(localizePath(locale, HOME_PATH), request.url));
  } else if (!session) {
    const login = new URL(localizePath(locale, "/login"), request.url);
    if (path !== "/") login.searchParams.set("next", path + search);
    const response = NextResponse.redirect(login);
    if (token) response.cookies.delete(SESSION_COOKIE); // expired or tampered
    return response;
  }

  // a signed-in user sees the app in the language of their profile (F12): move to its prefix
  if (session && !isPublicPath(path)) {
    const wanted: Locale = hasLocale(session.locale) ? session.locale : defaultLocale;
    if (wanted !== locale) {
      // the path is set on a copy of this request's address, so a path that starts with "//" cannot name another host
      // (Cloudflare audit F-b107a45328)
      const url = request.nextUrl.clone();
      url.pathname = localizePath(wanted, path);
      return NextResponse.redirect(url);
    }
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
