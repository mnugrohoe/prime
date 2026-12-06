import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountBrandIds, cardLook, cleanDomain, formatLogo, parseLogo } from "./account-brands";
import { accountLogos, brandfetchLogoUrl, logoSources } from "./account-logos";

describe("accountLogos", () => {
  it("names only known brands", () => {
    for (const brand of Object.keys(accountLogos)) expect(accountBrandIds).toContain(brand);
  });

  it("has a drawable file for every logo (an SVG without xmlns shows nothing in an <img>)", () => {
    for (const logo of Object.values(accountLogos)) {
      const svg = readFileSync(`public${logo!.src}`, "utf8");
      expect(svg, logo!.src).toMatch(/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      expect(svg, logo!.src).toMatch(new RegExp(`^<svg width="${logo!.width}" height="${logo!.height}"`));
    }
  });
});

describe("the logo column", () => {
  it("reads a brand, another bank's website and a network", () => {
    expect(parseLogo("bca/visa")).toEqual({ brand: "bca", domain: null, network: "visa" });
    expect(parseLogo("bsi.co.id/visa")).toEqual({ brand: null, domain: "bsi.co.id", network: "visa" });
    expect(parseLogo("/mastercard")).toEqual({ brand: null, domain: null, network: "mastercard" });
    expect(parseLogo("nonsense")).toEqual({ brand: null, domain: null, network: null });
  });

  it("saves a known brand's website as the brand, so it keeps its color and local logo", () => {
    expect(parseLogo("bca.co.id").brand).toBe("bca");
    expect(formatLogo("bca.co.id", null)).toBe("bca");
    expect(formatLogo("bsi.co.id", "visa")).toBe("bsi.co.id/visa");
    expect(formatLogo(null, "jcb")).toBe("/jcb");
    expect(formatLogo(null, null)).toBe("");
  });

  it("cleans a pasted address down to its domain", () => {
    expect(cleanDomain("https://www.BankBSI.co.id/personal")).toBe("bankbsi.co.id");
    expect(cleanDomain("bsi")).toBeNull();
    expect(cleanDomain("not a site.com")).toBeNull();
  });

  it("does not take a brand from the name once another bank is picked", () => {
    const look = cardLook({ name: "BCA lama", type: "BANK", logo: "bsi.co.id" });
    expect(look.brand).toBeNull();
    expect(look.domain).toBe("bsi.co.id");
  });
});

describe("logoSources", () => {
  it("tries the local file, then Brandfetch's logo and icon", () => {
    const sources = logoSources({ brand: "bca", domain: null }, "id123");
    expect(sources.map((s) => s.src)).toEqual([
      "/logos/bca.svg",
      brandfetchLogoUrl("bca.co.id", "logo", "id123"),
      brandfetchLogoUrl("bca.co.id", "icon", "id123"),
    ]);
  });

  it("uses Brandfetch for a brand without a local file and for any website", () => {
    expect(logoSources({ brand: "bibit", domain: null }, "id123")[0]!.src).toContain("/domain/bibit.id/");
    expect(logoSources({ brand: null, domain: "bsi.co.id" }, "id123")).toHaveLength(2);
  });

  it("skips Brandfetch without a client id", () => {
    expect(logoSources({ brand: "bibit", domain: null }, "")).toEqual([]);
    expect(logoSources({ brand: "bca", domain: null }, "")).toHaveLength(1);
  });

  it("asks Brandfetch for a 404 when it has no logo, so the next source is tried", () => {
    expect(brandfetchLogoUrl("bsi.co.id", "logo", "abc")).toBe(
      "https://cdn.brandfetch.io/domain/bsi.co.id/h/64/theme/dark/fallback/404/logo?c=abc",
    );
  });
});
