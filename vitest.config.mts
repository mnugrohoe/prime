import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// docs/14-TESTING-QA.md, set up as the Next.js testing guide recommends (node_modules/next/dist/docs/app/
// guides/testing/vitest.md). Two projects, both run by `pnpm test`:
// - unit: the pure rules (`*.test.ts`), in Node. No Sheets, no Supabase, no browser.
// - component: client components with React Testing Library (`*.test.tsx`), in jsdom. jsdom draws no CSS,
//   so layout (sizes, overflow, what scrolls) is checked by the Playwright tests in e2e/.
// Async Server Components are not supported by Vitest; e2e/ covers the screens built from them.
const exclude = ["node_modules/**", ".next/**", ".claude/**", "e2e/**"];

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    // this PC is fragile (docs/HANDOVER.md): two workers at most, so a full run neither freezes it nor
    // starves the jsdom tests into their timeouts
    maxWorkers: 2,
    projects: [
      { extends: true, test: { name: "unit", include: ["**/*.test.ts"], exclude, environment: "node" } },
      {
        extends: true,
        test: {
          name: "component",
          include: ["**/*.test.tsx"],
          exclude,
          environment: "jsdom",
          setupFiles: ["./test/setup-dom.ts"],
          // user-event drives Base UI popups step by step; under load one test can take seconds
          testTimeout: 30_000,
        },
      },
    ],
  },
});
