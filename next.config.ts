import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server only: a phone on the home Wi-Fi opens the app by the computer's address (192.168.x.x).
  // Without this, Next.js blocks its JavaScript there, so nothing interactive works (the More button,
  // drawers, forms) while plain links still do. DEV_ORIGINS adds others, comma separated (a tunnel).
  allowedDevOrigins: ["192.168.*.*", ...(process.env.DEV_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [])],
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
