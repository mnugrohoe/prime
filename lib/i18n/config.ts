// Locale settings shared by the proxy, server code and client components.
// The default locale has no URL prefix; other locales use one, such as /id/... (Q20).
// Add a locale here together with its messages file in messages/.

export const locales = ["en", "id", "ko", "ja", "zh-Hans", "zh-Hant"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** The Intl locale for month and weekday names in each UI language. */
export const intlLocales: Record<Locale, string> = {
  en: "en-GB",
  id: "id-ID",
  ko: "ko-KR",
  ja: "ja-JP",
  "zh-Hans": "zh-CN",
  "zh-Hant": "zh-TW",
};

export function hasLocale(value: string | undefined): value is Locale {
  return (locales as readonly string[]).includes(value ?? "");
}

/** Path the browser should see for a route in the given locale. */
export function localizePath(locale: Locale, path: string): string {
  if (locale === defaultLocale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Route path without a locale prefix, for matching the active nav item. */
export function stripLocale(pathname: string): string {
  const segment = pathname.split("/")[1];
  if (!hasLocale(segment)) return pathname;
  return pathname.slice(segment.length + 1) || "/";
}
