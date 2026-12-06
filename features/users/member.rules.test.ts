import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { temporaryPassword } from "./member.rules";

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
