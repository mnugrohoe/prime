import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountBrandIds } from "./account-brands";
import { accountLogos } from "./account-logos";

describe("accountLogos", () => {
  it("names only known brands", () => {
    for (const brand of Object.keys(accountLogos)) expect(accountBrandIds).toContain(brand);
  });

  it("has a drawable file for every logo (an SVG without xmlns shows nothing in an <img>)", () => {
    for (const logo of Object.values(accountLogos)) {
      const svg = readFileSync(`public${logo!.src}`, "utf8");
      expect(svg, logo!.src).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      expect(svg, logo!.src).toContain(`viewBox="0 0 ${logo!.width} ${logo!.height}"`);
    }
  });
});
