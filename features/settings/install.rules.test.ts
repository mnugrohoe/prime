import { describe, expect, it } from "vitest";
import { INSTALL_OFFER_DAY, installVisit, parseDays } from "./install.rules";

describe("installVisit", () => {
  it("does not offer the guide on the first open", () => {
    expect(installVisit([], "2026-12-18")).toEqual({ days: ["2026-12-18"], offer: false });
  });

  it("counts a day once, however often the app opens", () => {
    expect(installVisit(["2026-12-18"], "2026-12-18")).toEqual({ days: ["2026-12-18"], offer: false });
  });

  it("offers it on the third day opened", () => {
    expect(INSTALL_OFFER_DAY).toBe(3);
    expect(installVisit(["2026-12-16", "2026-12-17"], "2026-12-18")).toEqual({ days: ["2026-12-16", "2026-12-17", "2026-12-18"], offer: true });
  });

  it("keeps at most three days and drops what is not a day", () => {
    expect(installVisit(["x", "2026-12-15", "2026-12-16", "2026-12-17"], "2026-12-18").days).toEqual(["2026-12-16", "2026-12-17", "2026-12-18"]);
  });
});

describe("parseDays", () => {
  it("reads a stored list and ignores anything else", () => {
    expect(parseDays('["2026-12-18", 4]')).toEqual(["2026-12-18"]);
    expect(parseDays("{")).toEqual([]);
    expect(parseDays(null)).toEqual([]);
    expect(parseDays('"a"')).toEqual([]);
  });
});
