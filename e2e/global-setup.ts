import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import type { FullConfig } from "@playwright/test";
import { SESSION_COOKIE, signSession, type SessionPayload } from "../lib/session-token";

// Signs a session for the Developer login `dev` and saves it as Playwright's storage state, with the
// install guide marked as seen so it never covers a page. Reads .env.local: the development Supabase
// project only (docs/06-AGENTS.md §4). The token stays on this machine (e2e/.auth is not committed).
export default async function globalSetup(config: FullConfig) {
  // a cloud session has the variables set and no file
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  // plain pg: Playwright loads this file as CommonJS, which the generated Prisma client is not
  const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("e2e: DATABASE_URL or SUPABASE_DB_URL must be set in .env.local");
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const user = await db
    .query<{ id: string; role: string; person: string | null; timezone: string; session_version: number }>(
      "select id, role, person, timezone, session_version from public.users where username = $1",
      ["dev"],
    )
    .then((r) => r.rows[0]);
  if (!user) {
    await db.end();
    throw new Error("e2e: no `dev` login in the development project (docs/09-SETUP.md)");
  }
  // a device row for the run, as signing in would make (the session list)
  const sid = await db
    .query<{ id: string }>(
      "insert into public.sessions (user_id, expires_at, user_agent) values ($1, now() + interval '1 day', 'Prime e2e') returning id",
      [user.id],
    )
    .then((r) => r.rows[0].id)
    .finally(() => db.end());

  const token = await signSession({
    userId: user.id,
    role: user.role as SessionPayload["role"],
    person: user.person as SessionPayload["person"],
    timezone: user.timezone,
    locale: "en",
    sessionVersion: user.session_version,
    sid,
  });
  const origin = new URL(config.projects[0].use.baseURL ?? "http://localhost:3000").origin;
  mkdirSync("e2e/.auth", { recursive: true });
  writeFileSync(
    "e2e/.auth/dev.json",
    JSON.stringify({
      cookies: [
        { name: SESSION_COOKIE, value: token, domain: new URL(origin).hostname, path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" },
      ],
      origins: [{ origin, localStorage: [{ name: "prime.installGuide.seen", value: "1" }, { name: "prime.pushPrompt.never", value: "1" }] }],
    }),
  );
}
