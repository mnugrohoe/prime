import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, HOME_PATH } from "@/features/auth";
import { SESSION_COOKIE } from "@/lib/session-token";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

// requireSession() redirects dead sessions here because pages cannot delete cookies (Q78). Only a dead session's cookie is
// deleted: a link on another site that opens this route cannot sign a member out (Cloudflare audit F-f37a952463).
export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("locale") ?? undefined;
  const locale = hasLocale(param) ? param : defaultLocale;
  if (await getCurrentUser()) return NextResponse.redirect(new URL(localizePath(locale, HOME_PATH), request.url));
  const response = NextResponse.redirect(new URL(localizePath(locale, "/login"), request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
