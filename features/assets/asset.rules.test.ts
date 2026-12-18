import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import { assetProblems, tidyAsset, warrantyEnded } from "./asset.rules";

const day = (d: number) => calendarDate(2026, 3, d);

describe("tidyAsset", () => {
  const asset = { type: "GADGET" as const, status: "ACTIVE" as const, plateNumber: "B 1 XY", soldDate: day(2), soldPriceIdr: 5 };
  it("drops the plate of a non-vehicle and the sale of an unsold asset", () => {
    expect(tidyAsset(asset)).toMatchObject({ plateNumber: "", soldDate: null, soldPriceIdr: null });
    expect(tidyAsset({ ...asset, status: "DISPOSED" })).toMatchObject({ soldDate: null });
  });
  it("keeps them where they belong", () => {
    expect(tidyAsset({ ...asset, type: "VEHICLE", status: "SOLD" })).toMatchObject({ plateNumber: "B 1 XY", soldDate: day(2), soldPriceIdr: 5 });
  });
});

describe("assetProblems", () => {
  const base = { status: "ACTIVE" as const, purchaseDate: day(10), warrantyEnd: null, soldDate: null };
  it("accepts a plain asset", () => {
    expect(assetProblems(base)).toEqual({});
    expect(assetProblems({ ...base, purchaseDate: null, warrantyEnd: day(1) })).toEqual({});
  });
  it("needs the date of a sale, not before the purchase", () => {
    expect(assetProblems({ ...base, status: "SOLD" })).toEqual({ soldDate: "required" });
    expect(assetProblems({ ...base, status: "SOLD", soldDate: day(9) })).toEqual({ soldDate: "order" });
    expect(assetProblems({ ...base, status: "SOLD", soldDate: day(10) })).toEqual({});
  });
  it("does not let a warranty end before the purchase", () => {
    expect(assetProblems({ ...base, warrantyEnd: day(9) })).toEqual({ warrantyEnd: "order" });
  });
});

describe("warrantyEnded", () => {
  it("ends after the warranty's last day, not on it", () => {
    expect(warrantyEnded(calendarDate(2026, 12, 17), "2026-12-18")).toBe(true);
    expect(warrantyEnded(calendarDate(2026, 12, 18), "2026-12-18")).toBe(false);
    expect(warrantyEnded(calendarDate(2027, 6, 1), "2026-12-18")).toBe(false);
  });
});
