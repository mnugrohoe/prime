import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { expect, it, vi } from "vitest";

// The real sign-in and session actions against the development Supabase project, without a server: light
// enough for a PC that cannot run the browser test. It adds two temporary logins and deletes them, so it
// runs only with DEV_DB_TEST=1: `DEV_DB_TEST=1 pnpm exec vitest run lib/sign-in.dev --environment=node`.
const browser = vi.hoisted(() => ({ jar: new Map<string, string>() }));
vi.mock("next/root-params", () => ({ locale: async () => "en" }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (browser.jar.has(name) ? { value: browser.jar.get(name)! } : undefined),
    set: (name: string, value: string) => void browser.jar.set(name, value),
    delete: (name: string) => void browser.jar.delete(name),
  }),
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/130.0", "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("next/cache", () => ({ io: async () => {}, revalidatePath: () => {}, updateTag: () => {}, revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));
vi.mock("next/server", () => ({ after: (job: () => unknown) => void job() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  useRouter: () => ({}),
}));

it.skipIf(process.env.DEV_DB_TEST !== "1")("signs in, lists, and signs devices out", async () => {
  // a cloud session has the variables set and no file
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { prisma } = await import("./prisma");
  const auth = await import("@/features/auth/auth.actions");
  const { getCurrentUser } = await import("@/features/auth/auth.queries");
  const { revokeOwnSession } = await import("@/features/auth/session.actions");
  const { sessionViews } = await import("@/features/auth/session.view");
  const { signOutOtherDevices } = await import("@/features/settings/settings.actions");
  const { revokeMemberSession } = await import("@/features/users/member.actions");

  const password = randomBytes(18).toString("base64url");
  const hash = await bcrypt.hash(password, 10);
  const stamp = Date.now().toString(36);
  const make = (kind: string, role: string) =>
    prisma().users.create({ data: { username: `e2e-${kind}-d-${stamp}`, display_name: "smoke", password_hash: hash, role, person: "Kids" } });
  const member = await make("member", "MEMBER");
  const admin = await make("admin", "ADMIN");
  const reader = { locale: "en" as const, timezone: "Asia/Jakarta" };

  /** A browser of its own, signed in. */
  const signIn = async (username: string) => {
    browser.jar = new Map();
    const form = new FormData();
    form.set("username", username);
    form.set("password", password);
    await expect(auth.login(null, form)).rejects.toThrow(/redirect:.*dashboard/);
    return browser.jar;
  };
  const who = async (jar: Map<string, string>) => {
    browser.jar = jar;
    return (await getCurrentUser())?.id ?? null;
  };
  const list = async () => (await sessionViews([member.id], reader)).get(member.id) ?? [];

  try {
    const a = await signIn(member.username);
    const b = await signIn(member.username);
    expect(await who(a)).toBe(member.id);
    expect(await who(b)).toBe(member.id);

    browser.jar = a;
    const both = await list();
    expect(both).toHaveLength(2);
    expect(both.filter((v) => v.current)).toHaveLength(1);
    expect(both[0]).toMatchObject({ device: "Chrome · Windows", ip: "203.0.113.7", place: null });

    // sign the other one out
    expect((await revokeOwnSession(both.find((v) => !v.current)!.id)).ok).toBe(true);
    expect(await who(b)).toBeNull();
    expect(await who(a)).toBe(member.id);

    // "sign out other devices" keeps this one
    const c = await signIn(member.username);
    browser.jar = a;
    expect((await signOutOtherDevices())?.ok).toBe(true);
    expect(await who(a)).toBe(member.id);
    expect(await who(c)).toBeNull();

    // log out: the copied cookie stops working too
    const copy = new Map(a);
    browser.jar = a;
    await expect(auth.logout(new FormData())).rejects.toThrow(/redirect:.*login/);
    expect(await who(copy)).toBeNull();

    // an Admin signs a member's device out
    const d = await signIn(member.username);
    const boss = await signIn(admin.username);
    const [only] = await list();
    // a member cannot reach the Admin's action
    browser.jar = d;
    await expect(revokeMemberSession(admin.id, only!.id)).rejects.toThrow(/redirect/);
    browser.jar = boss;
    expect((await revokeMemberSession(member.id, only!.id)).ok).toBe(true);
    expect(await who(d)).toBeNull();
    expect(await who(boss)).toBe(admin.id);
  } finally {
    await prisma().users.deleteMany({ where: { id: { in: [member.id, admin.id] } } });
    await prisma().$disconnect();
  }
}, 120_000);
