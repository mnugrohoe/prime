import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { FullConfig } from "@playwright/test";
import { SESSION_COOKIE, signSession } from "../lib/session-token";

// Signs a session for the Developer login `dev` and saves it as Playwright's storage state, with the
// install guide marked as seen so it never covers a page. Reads .env.local: the development Supabase
// project only (docs/06-AGENTS.md §5). The token stays on this machine (e2e/.auth is not committed).
export default async function globalSetup(config: FullConfig) {
  process.loadEnvFile(".env.local");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("e2e: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local");

  const { data: user, error } = await createClient(url, key, { auth: { persistSession: false } })
    .from("users")
    .select("id, role, person, timezone, session_version")
    .eq("username", "dev")
    .maybeSingle();
  if (error || !user) throw new Error("e2e: no `dev` login in the development project (docs/09-SETUP.md)");

  const token = await signSession({
    userId: user.id,
    role: user.role,
    person: user.person,
    timezone: user.timezone,
    locale: "en",
    sessionVersion: user.session_version,
  });
  const origin = new URL(config.projects[0].use.baseURL ?? "http://localhost:3000").origin;
  mkdirSync("e2e/.auth", { recursive: true });
  writeFileSync(
    "e2e/.auth/dev.json",
    JSON.stringify({
      cookies: [
        { name: SESSION_COOKIE, value: token, domain: new URL(origin).hostname, path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" },
      ],
      origins: [{ origin, localStorage: [{ name: "prime.installGuide.seen", value: "1" }] }],
    }),
  );
}
