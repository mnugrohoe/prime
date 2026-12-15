import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { openText, sealContext, sealText } from "./chat.crypto";

const key = randomBytes(32);
const context = sealContext("conv-1", "msg-1");

describe("chat seal", () => {
  it("opens what it sealed, with text that cannot be read in the seal", () => {
    const sealed = sealText(key, context, "kopi 25rb cash");
    expect(sealed).not.toContain("kopi");
    expect(openText(key, context, sealed)).toBe("kopi 25rb cash");
  });
  it("uses a new IV each time", () => {
    expect(sealText(key, context, "a")).not.toBe(sealText(key, context, "a"));
  });
  it("refuses another key, another message, a changed or foreign text", () => {
    const sealed = sealText(key, context, "secret");
    expect(openText(randomBytes(32), context, sealed)).toBeNull();
    expect(openText(key, sealContext("conv-1", "msg-2"), sealed)).toBeNull();
    expect(openText(key, sealContext("conv-2", "msg-1"), sealed)).toBeNull();
    const flipped = sealed.slice(0, -4) + (sealed.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(openText(key, context, flipped)).toBeNull();
    expect(openText(key, context, "plain text")).toBeNull();
    expect(openText(key, context, "v1.")).toBeNull();
  });
  it("handles accents and an empty text", () => {
    expect(openText(key, context, sealText(key, context, "Rp 25.000 — kopi ☕"))).toBe("Rp 25.000 — kopi ☕");
    expect(openText(key, context, sealText(key, context, ""))).toBe("");
  });
});
