import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server only: a phone on the home Wi-Fi opens the app by the computer's address (192.168.x.x).
  // Without this, Next.js blocks its JavaScript there, so nothing interactive works (the More button,
  // drawers, forms) while plain links still do. DEV_ORIGINS adds others, comma separated (a tunnel).
  allowedDevOrigins: ["192.168.*.*", ...(process.env.DEV_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [])],
  // the push service worker is never cached, so a new one reaches phones at once (R2.5)
  async headers() {
    return [
      // no other site may show Prime inside a frame, so a page cannot be overlaid to trick a tap (audit S8, 2026-12-17)
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  experimental: {
    agentFeedback: true,
    // The root layout sits under app/[locale], so unmatched URLs need app/global-not-found.tsx.
    globalNotFound: true,
    // the browser keeps a visited page for 30 seconds, so going back and forth between tabs does not
    // read the spreadsheets again; any save clears it (revalidatePath), so a write still shows at once
    staleTimes: { dynamic: 30 },
  },
  // the progress page reads the plan file at request time (features/progress)
  outputFileTracingIncludes: { "/*/progress": ["./docs/08-IMPLEMENTATION.md"], "/*/settings/*": ["./CHANGELOG.md"] },
  cacheComponents: true,
  // the spreadsheet reads (lib/sheets-cache.ts): a write clears them at once; a hand edit in the sheet shows
  // within a minute; an entry nobody asked for in an hour is dropped
  cacheLife: { sheets: { stale: 30, revalidate: 60, expire: 3600 } },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
