import "server-only";
import { intlLocales, type Locale } from "@/lib/i18n/config";
import { deviceName } from "@/lib/session-info.rules";
import { liveSessions } from "@/lib/sessions";
import { readSessionCookie } from "@/lib/session";
import type { SessionView } from "./session-list";

// The signed-in devices as the list shows them, in the reader's time zone and language.

export async function sessionViews(userIds: string[], reader: { locale: Locale; timezone: string }): Promise<Map<string, SessionView[]>> {
  const [rows, cookie] = await Promise.all([liveSessions(userIds), readSessionCookie()]);
  const locale = intlLocales[reader.locale];
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: reader.timezone });
  const countries = new Intl.DisplayNames(locale, { type: "region" });
  const views = new Map<string, SessionView[]>();
  for (const row of rows) {
    const country = row.country && /^[A-Z]{2}$/.test(row.country) ? countries.of(row.country) : row.country;
    const list = views.get(row.userId) ?? [];
    list.push({
      id: row.id,
      device: deviceName(row.userAgent),
      place: [row.city, country].filter(Boolean).join(", ") || null,
      ip: row.ip,
      lastSeen: time.format(row.lastSeenAt),
      signedIn: time.format(row.createdAt),
      current: row.id === cookie?.sid,
    });
    views.set(row.userId, list);
  }
  return views;
}
