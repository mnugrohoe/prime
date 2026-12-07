import { describe, expect, it } from "vitest";
import {
  canRevoke,
  effectiveRole,
  expiresAt,
  generateKey,
  grantableRoles,
  keyFromHeaders,
  keyState,
  looksLikeKey,
  newKeySchema,
  shownPart,
} from "./api-key.rules";

const bytes = (values: number[]) => () => Uint8Array.from(values);

describe("generateKey", () => {
  it("makes prime_ and 40 base62 characters", () => {
    let n = 0;
    const key = generateKey((size) => Uint8Array.from({ length: size }, () => n++ % 256));
    expect(key).toMatch(/^prime_[0-9A-Za-z]{40}$/);
    expect(looksLikeKey(key)).toBe(true);
  });

  it("skips bytes from 248, so every character is equally likely", () => {
    // 248..255 skipped, 0 → "0", 61 → "z", 62 → "0" again
    const key = generateKey(bytes([248, 255, 0, 61, 62, ...Array(80).fill(1)]));
    expect(key.slice(6, 9)).toBe("0z0");
  });

  it("asks again when a whole batch was skipped", () => {
    let calls = 0;
    const key = generateKey((size) => new Uint8Array(size).fill(calls++ === 0 ? 250 : 10));
    expect(key).toMatch(/^prime_A{40}$/);
  });

  it("shows only prime_ and 6 characters", () => {
    expect(shownPart("prime_abcdef1234567890abcdef1234567890abcd")).toBe("prime_abcdef");
  });
});

describe("keyFromHeaders", () => {
  const key = `prime_${"a".repeat(40)}`;

  it("reads a bearer token or X-API-Key", () => {
    expect(keyFromHeaders(`Bearer ${key}`, null)).toBe(key);
    expect(keyFromHeaders(`bearer   ${key}`, null)).toBe(key);
    expect(keyFromHeaders(null, ` ${key} `)).toBe(key);
  });

  it("refuses anything not shaped like a key", () => {
    expect(keyFromHeaders(null, null)).toBeNull();
    expect(keyFromHeaders("Basic abc", null)).toBeNull();
    expect(keyFromHeaders(`Bearer ${key}x`, null)).toBeNull();
    expect(keyFromHeaders(null, "prime_short")).toBeNull();
  });
});

describe("roles", () => {
  it("gives a key at most its maker's role", () => {
    expect(grantableRoles("DEVELOPER")).toEqual(["DEVELOPER", "ADMIN", "MEMBER"]);
    expect(grantableRoles("ADMIN")).toEqual(["ADMIN", "MEMBER"]);
    expect(grantableRoles("MEMBER")).toEqual(["MEMBER"]);
  });

  it("lets you revoke your own keys; Admins revoke others' at or below their role", () => {
    const key = (createdBy: string, role: "DEVELOPER" | "ADMIN" | "MEMBER") => ({ createdBy, role });
    expect(canRevoke({ id: "m", role: "MEMBER" }, key("m", "MEMBER"))).toBe(true);
    expect(canRevoke({ id: "m", role: "MEMBER" }, key("x", "MEMBER"))).toBe(false);
    expect(canRevoke({ id: "a", role: "ADMIN" }, key("x", "MEMBER"))).toBe(true);
    expect(canRevoke({ id: "a", role: "ADMIN" }, key("x", "DEVELOPER"))).toBe(false);
    expect(canRevoke({ id: "d", role: "DEVELOPER" }, key("x", "DEVELOPER"))).toBe(true);
  });

  it("takes a key down with its maker", () => {
    expect(effectiveRole("ADMIN", "ADMIN")).toBe("ADMIN");
    expect(effectiveRole("MEMBER", "DEVELOPER")).toBe("MEMBER");
    expect(effectiveRole("ADMIN", "MEMBER")).toBe("MEMBER");
    expect(effectiveRole("DEVELOPER", "ADMIN")).toBe("ADMIN");
  });
});

describe("expiry and state", () => {
  const now = new Date("2026-12-07T00:00:00Z");

  it("counts minutes, hours or days, or never", () => {
    expect(expiresAt(now, { amount: 30, unit: "days" })?.toISOString()).toBe("2027-01-06T00:00:00.000Z");
    expect(expiresAt(now, { amount: 1, unit: "hours" })?.toISOString()).toBe("2026-12-07T01:00:00.000Z");
    expect(expiresAt(now, { amount: 15, unit: "minutes" })?.toISOString()).toBe("2026-12-07T00:15:00.000Z");
    expect(expiresAt(now, "never")).toBeNull();
  });

  it("is revoked, expired or active", () => {
    expect(keyState({ revokedAt: now, expiresAt: null }, now)).toBe("revoked");
    expect(keyState({ revokedAt: null, expiresAt: now }, now)).toBe("expired");
    expect(keyState({ revokedAt: null, expiresAt: new Date(now.getTime() + 1) }, now)).toBe("active");
    expect(keyState({ revokedAt: null, expiresAt: null }, now)).toBe("active");
  });

  it("takes 5 minutes to 10 years, or never", () => {
    const key = (lifetime: unknown, name = "Bot") => newKeySchema.safeParse({ name, role: "MEMBER", access: "read", lifetime }).success;
    expect(key({ amount: 1, unit: "hours" })).toBe(true);
    expect(key({ amount: 5, unit: "minutes" })).toBe(true);
    expect(key({ amount: 3650, unit: "days" })).toBe(true);
    expect(key("never")).toBe(true);
    expect(key({ amount: 4, unit: "minutes" })).toBe(false);
    expect(key({ amount: 3651, unit: "days" })).toBe(false);
    expect(key({ amount: 1.5, unit: "hours" })).toBe(false);
    expect(key({ amount: 1, unit: "weeks" })).toBe(false);
    expect(key("never", " ")).toBe(false);
  });
});
