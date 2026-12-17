// The address the app is served at, for links in emails and the OAuth issuer. It comes from configuration and
// never from the request, so a forged Host or X-Forwarded-Host header cannot point a reset link at another site.

/** APP_URL, else Vercel's production address, else http://localhost:3000 in development; null in production without either. */
export function originFrom(env: { APP_URL?: string; VERCEL_PROJECT_PRODUCTION_URL?: string; NODE_ENV?: string }): string | null {
  const configured = env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return env.NODE_ENV === "production" ? null : "http://localhost:3000";
}
