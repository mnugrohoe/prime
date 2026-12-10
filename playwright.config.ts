import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (docs/14-TESTING-QA.md §1), as the Next.js testing guide recommends
// (node_modules/next/dist/docs/app/guides/testing/playwright.md): what jsdom cannot see, such as layout,
// what scrolls, the phone drawer, and the screens built from async Server Components.
// - Runs in the installed Chrome against the dev server, started here unless one already runs on the port.
//   E2E_BASE_URL points it at another local server, for example a production build (`pnpm build && pnpm start`).
// - Signed in as the Developer login `dev` of the Supabase project in .env.local, which is the development
//   project only (docs/06-AGENTS.md §5). The tests read and never save, except e2e/crud.spec.ts, which
//   adds, edits and deletes one entry and runs only with E2E_WRITE=1 (docs/14-TESTING-QA.md §1).
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // the dev server compiles each page on its first visit
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    channel: "chrome",
    storageState: "e2e/.auth/dev.json",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `pnpm dev --port ${port}`, url: `${baseURL}/login`, reuseExistingServer: true, timeout: 180_000 },
});
