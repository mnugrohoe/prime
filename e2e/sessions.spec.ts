import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";
import { expect, test, type Browser, type Page } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { SESSION_COOKIE, signSession, type SessionPayload } from "../lib/session-token";
import { watchErrors } from "./helpers";

// Sign-in and the session manager through the real login form. It adds two temporary logins to the
// development Supabase project (never production, docs/06-AGENTS.md §4) and deletes them afterwards,
// so it runs only with E2E_WRITE=1 and against a local server.
const write = process.env.E2E_WRITE === "1";
const password = randomBytes(18).toString("base64url");
const s = en.settings.security.sessions;
const count = (n: number) => s.title.replace("{count}", String(n));

let db: pg.Client;
const people = { member: { id: "", username: "" }, admin: { id: "", username: "" } };

test.beforeAll(async ({}, info) => {
  if (!write) return;
  // a cloud session has the variables set and no file
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL });
  db.on("error", () => undefined); // an idle drop is handled in afterAll
  await db.connect();
  const hash = await bcrypt.hash(password, 10);
  for (const [key, role] of [["member", "MEMBER"], ["admin", "ADMIN"]] as const) {
    // users_username_format: at most 32 characters
    const username = `e2e-${key}-${info.project.name[0]}-${Date.now().toString(36)}`;
    const { rows } = await db.query<{ id: string }>(
      "insert into public.users (username, display_name, password_hash, role, person) values ($1, $1, $2, $3, 'Kids') returning id",
      [username, hash, role],
    );
    people[key] = { id: rows[0]!.id, username };
  }
});

test.afterAll(async () => {
  if (!write || !db) return;
  // the first connection sits idle for the whole test and the pooler drops it: clean up on a fresh one
  await db.end().catch(() => undefined);
  const fresh = new pg.Client({ connectionString: process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL });
  await fresh.connect();
  // the sessions go with them
  await fresh.query("delete from public.users where id = any($1::uuid[])", [[people.member.id, people.admin.id].filter(Boolean)]);
  await fresh.end();
});

/** A browser of its own, signed in through the login form. */
async function signIn(browser: Browser, origin: string, username: string): Promise<{ page: Page; errors: string[] }> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: "prime.installGuide.seen", value: "1" }, { name: "prime.pushPrompt.never", value: "1" }] }] },
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto("/login");
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: en.auth.login.submit }).click();
  await page.waitForURL(/\/dashboard/);
  return { page, errors };
}

/** The list on Settings → Security of the signed-in browser. */
async function openSecurity(page: Page, devices: number) {
  await page.goto("/settings/security");
  await expect(page.getByRole("heading", { name: count(devices) }).locator("visible=true")).toBeVisible();
}

async function expectSignedOut(page: Page) {
  await page.goto("/dashboard");
  await page.waitForURL(/\/login/);
  await expect(page.locator("#username")).toBeVisible();
}

test("sign-in, the device list and signing devices out", async ({ browser, baseURL }, info) => {
  test.skip(!write, "adds logins: run with E2E_WRITE=1 against the development project");
  test.setTimeout(900_000);
  const url = new URL(baseURL!);
  expect(url.hostname, "writes only to a local server").toMatch(/^(localhost|127\.0\.0\.1)$/);
  const phone = info.project.name === "phone";

  const first = await signIn(browser, url.origin, people.member.username);
  const second = await signIn(browser, url.origin, people.member.username);

  // both listed, one of them this device
  await openSecurity(first.page, 2);
  await expect(first.page.getByText(s.thisDevice).locator("visible=true")).toHaveCount(1);
  const signOut = first.page.getByRole("button", { name: new RegExp(`^${s.signOut} (?!other devices|everywhere)`) }).locator("visible=true");
  await expect(signOut).toHaveCount(1);
  await expect(signOut).toContainText(phone ? "Android" : "Chrome");

  // sign the other out: gone from the list, and its next page is the login page
  await signOut.click();
  await expect(first.page.getByRole("heading", { name: count(1) }).locator("visible=true")).toBeVisible();
  await expectSignedOut(second.page);

  // log out, sign in again: the old row is not listed
  if (phone) await first.page.goto("/more");
  else await first.page.locator("[data-sidebar=footer] [data-sidebar=menu-button]").click();
  const logOut = phone
    ? first.page.getByRole("button", { name: en.user.logOut }).locator("visible=true")
    : first.page.getByRole("menuitem", { name: en.user.logOut });
  await logOut.click();
  await first.page.waitForURL(/\/login/);
  const again = await signIn(browser, url.origin, people.member.username);
  await openSecurity(again.page, 1);

  // an Admin sees the member's device and signs it out
  const admin = await signIn(browser, url.origin, people.admin.username);
  await admin.page.goto("/settings/members");
  await admin.page.getByRole("button").filter({ hasText: `@${people.member.username}` }).locator("visible=true").click();
  const sheet = admin.page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: count(1) })).toBeVisible();
  await sheet.getByRole("button", { name: new RegExp(`^${s.signOut} (?!other devices|everywhere)`) }).click();
  await expect(sheet.getByRole("heading", { name: count(0) })).toBeVisible();
  await expectSignedOut(again.page);

  // a cookie from before the session manager (no device row) is refused
  const old = await signSession({
    userId: people.member.id,
    role: "MEMBER",
    person: null,
    timezone: "Asia/Jakarta",
    locale: "en",
    sessionVersion: 1,
  } as SessionPayload);
  const stale = await browser.newContext({
    storageState: {
      cookies: [{ name: SESSION_COOKIE, value: old, domain: url.hostname, path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }],
      origins: [],
    },
  });
  await expectSignedOut(await stale.newPage());

  // the signed-out browsers are not checked for errors: their last page is a redirect
  expect([...first.errors, ...admin.errors]).toEqual([]);
});
