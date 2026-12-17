import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { canManage, rolesToGive, temporaryPassword } from "./member.rules";

describe("temporaryPassword", () => {
  it("is 12 characters that cannot be misread (no 0, O, 1, l, I)", () => {
    for (let i = 0; i < 200; i++) {
      const password = temporaryPassword((n) => randomBytes(n));
      expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{12}$/);
    }
  });
  it("skips bytes that would make some characters likelier", () => {
    // 56 letters: bytes 224 to 255 are skipped, so all-255 bytes never end; give it some usable ones after
    let call = 0;
    const random = (n: number) => new Uint8Array(n).fill(call++ === 0 ? 255 : 0);
    expect(temporaryPassword(random)).toBe("aaaaaaaaaaaa");
  });
  it("differs each time", () => {
    const seen = new Set(Array.from({ length: 50 }, () => temporaryPassword((n) => randomBytes(n))));
    expect(seen.size).toBe(50);
  });
});

describe("canManage", () => {
  it("lets a manager change logins at or below their own role", () => {
    expect(canManage("ADMIN", "MEMBER")).toBe(true);
    expect(canManage("ADMIN", "ADMIN")).toBe(true);
    expect(canManage("DEVELOPER", "DEVELOPER")).toBe(true);
    expect(canManage("DEVELOPER", "MEMBER")).toBe(true);
  });

  it("keeps an Admin away from a Developer's login", () => {
    expect(canManage("ADMIN", "DEVELOPER")).toBe(false);
    expect(canManage("MEMBER", "ADMIN")).toBe(false);
  });
});

describe("rolesToGive", () => {
  it("lets only a Developer give the Developer role", () => {
    expect(rolesToGive("DEVELOPER")).toContain("DEVELOPER");
    expect(rolesToGive("ADMIN")).not.toContain("DEVELOPER");
    expect(rolesToGive("ADMIN")).toEqual(expect.arrayContaining(["ADMIN", "MEMBER"]));
  });
});
