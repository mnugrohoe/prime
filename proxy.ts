import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";

// Locale routing (Q20): every route lives under app/[locale]. The default
// locale has no URL prefix, so /dashboard is rewritten to /en/dashboard, and a
// typed /en/dashboard is redirected to /dashboard. Other locales pass through.
// The auth check joins this proxy in the login task (see docs/15-DEBUGGING.md).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segment = pathname.split("/")[1];

  if (segment === defaultLocale) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(defaultLocale.length + 1) || "/";
    return NextResponse.redirect(url);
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
