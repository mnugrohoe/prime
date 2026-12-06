import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, inkOn, normalizeHex } from "./color-picker.rules";

describe("normalizeHex", () => {
  it("takes 3 or 6 digits, with or without #, any case", () => {
    expect(normalizeHex("#0060af")).toBe("#0060AF");
    expect(normalizeHex("0060AF")).toBe("#0060AF");
    expect(normalizeHex(" #06a ")).toBe("#0066AA");
  });
  it("refuses anything else", () => {
    expect(normalizeHex("")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("#0060AF80")).toBeNull();
    expect(normalizeHex("blue")).toBeNull();
  });
});

describe("hex and HSV", () => {
  it("round-trips the brand colors", () => {
    for (const hex of ["#0060AF", "#B5121B", "#FDB813", "#0B6B6E", "#475569", "#000000", "#FFFFFF"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });
  it("reads the primaries", () => {
    expect(hexToHsv("#FF0000")).toEqual([0, 100, 100]);
    expect(hexToHsv("#00FF00")).toEqual([120, 100, 100]);
    expect(hexToHsv("#0000FF")).toEqual([240, 100, 100]);
  });
  it("keeps the given hue for a gray", () => {
    expect(hexToHsv("#808080", 210)[0]).toBe(210);
  });
  it("clamps and wraps out-of-range channels", () => {
    expect(hsvToHex([360, 100, 100])).toBe("#FF0000");
    expect(hsvToHex([-120, 150, 120])).toBe("#0000FF");
  });
});

describe("inkOn", () => {
  it("white on dark, black on light", () => {
    expect(inkOn("#003D79")).toBe("#fff");
    expect(inkOn("#FDB813")).toBe("#000");
  });
});
