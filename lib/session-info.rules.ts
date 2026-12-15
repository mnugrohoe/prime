// Pure: what a signed-in device and its origin are, from the request's headers. No outside lookup: the
// place is what the host (Vercel) puts on the request, so a household's addresses go to nobody else.

export interface Origin {
  userAgent: string | null;
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
}

const cut = (value: string | null | undefined, max: number) => value?.trim().slice(0, max) || null;

export function originOf(headers: { get(name: string): string | null }): Origin {
  const city = headers.get("x-vercel-ip-city");
  let decoded = city;
  try {
    decoded = city && decodeURIComponent(city);
  } catch {
    // a malformed escape: keep it as sent
  }
  return {
    userAgent: cut(headers.get("user-agent"), 300),
    // the first address is the client's; the rest are the proxies it passed
    ip: cut(headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip"), 45),
    city: cut(decoded, 80),
    region: cut(headers.get("x-vercel-ip-country-region"), 10),
    country: cut(headers.get("x-vercel-ip-country"), 2),
  };
}

/** "Chrome · Android" from a user agent; null when neither is recognized. */
export function deviceName(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const first = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(userAgent))?.[1];
  // order matters: most browsers also claim Chrome and Safari, Android also claims Linux
  const browser = first([
    [/Edg(e|A|iOS)?\//, "Edge"],
    [/SamsungBrowser\//, "Samsung Internet"],
    [/OPR\//, "Opera"],
    [/Firefox\/|FxiOS\//, "Firefox"],
    [/Chrome\/|CriOS\//, "Chrome"],
    [/Safari\//, "Safari"],
  ]);
  const system = first([
    [/Android/, "Android"],
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Windows/, "Windows"],
    [/Mac OS X/, "macOS"],
    [/Linux/, "Linux"],
  ]);
  return [browser, system].filter(Boolean).join(" · ") || null;
}

/** How old "last active" may get before a request writes it again. */
export const SEEN_EVERY_MS = 15 * 60_000;

export const isStale = (lastSeen: Date, now: Date) => now.getTime() - lastSeen.getTime() >= SEEN_EVERY_MS;
