import { describe, expect, it } from "vitest";
import { mirrorTable, toMirrorRow } from "./backup.rules";

describe("mirror rows", () => {
  const synced = "2026-12-06T17:00:00.000Z";
  it("renames id to app_id, keeps values, stamps synced_at", () =>
    expect(toMirrorRow({ id: "a1", name: "BCA", active: true, amount: 0 }, synced)).toEqual({
      app_id: "a1",
      name: "BCA",
      active: true,
      amount: 0,
      synced_at: synced,
    }));
  it("writes calendar dates as days and other times in full", () => {
    const row = toMirrorRow({ date: new Date("2026-12-06T00:00:00.000Z"), updated_at: new Date("2026-12-06T08:30:00.000Z") }, synced);
    expect(row.date).toBe("2026-12-06");
    expect(row.updated_at).toBe("2026-12-06T08:30:00.000Z");
  });
  it("turns empty text, undefined and invalid dates into null", () =>
    expect(toMirrorRow({ remarks: "", logo: undefined, end_date: new Date("x") }, synced)).toMatchObject({ remarks: null, logo: null, end_date: null }));
  it("names the table", () => expect(mirrorTable("category_keyword")).toBe("mirror_category_keyword"));
});
