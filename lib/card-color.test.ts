import { describe, expect, it } from "vitest";
import { contrast, isHexColor, tuneCardColor } from "./card-color";

describe("contrast", () => {
  it("is 21:1 for black on white and 1:1 for a color on itself", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#336699", "#336699")).toBe(1);
  });
});

describe("tuneCardColor", () => {
  // bank brand colors and the owner's picks: dark, mid, very light, saturated
  const picks = ["#003d79", "#f37021", "#ffe600", "#00a651", "#e31e24", "#000000", "#ffffff", "#9b59b6", "not-a-color"];
  it.each(picks)("keeps text readable (4.5:1) on %s in both themes", (pick) => {
    const { light, dark } = tuneCardColor(pick);
    for (const card of [light, dark]) {
      expect(isHexColor(card.bg)).toBe(true);
      expect(contrast(card.bg, card.ink)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(picks)("gives %s a near-white logo shape with readable text on it", (pick) => {
    const { light, dark } = tuneCardColor(pick);
    for (const card of [light, dark]) {
      expect(contrast(card.logoBg, card.logoInk)).toBeGreaterThanOrEqual(4.5);
      // the shape is light like a white page (a logo drawn for one reads on it)
      expect(contrast(card.logoBg, "#ffffff")).toBeLessThan(1.6);
    }
  });
});

describe("isHexColor", () => {
  it("accepts #rrggbb only", () => {
    expect(isHexColor("#A1b2C3")).toBe(true);
    expect(isHexColor("#abc")).toBe(false);
    expect(isHexColor("red")).toBe(false);
  });
});
