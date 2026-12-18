import { describe, expect, it } from "vitest";
import { ACCENTS, BASES, DEFAULT_ACCENT, DEFAULT_BASE, accentHue, asAccent, asBase } from "./theme";

describe("theme", () => {
  it("falls back to teal and tinted for anything it does not know", () => {
    expect(asAccent("purple")).toBe("purple");
    expect(asAccent("red")).toBe(DEFAULT_ACCENT);
    expect(asBase("stone")).toBe("stone");
    expect(asBase(undefined)).toBe(DEFAULT_BASE);
  });
  it("keeps every accent away from red and green", () => {
    // destructive sits at hue 30, expense at 355, income at 155: an accent needs 30 degrees of room
    const away = (hue: number, from: number) => Math.min(Math.abs(hue - from), 360 - Math.abs(hue - from)) >= 30;
    for (const accent of ACCENTS) for (const from of [30, 355, 155]) expect(away(accentHue[accent], from), `${accent} vs ${from}`).toBe(true);
  });
  it("lists the default first", () => {
    expect(ACCENTS[0]).toBe(DEFAULT_ACCENT);
    expect(BASES[0]).toBe(DEFAULT_BASE);
  });
});
