import { describe, expect, it } from "vitest";
import { isWholeMonth, readPeriod } from "./assistant.period";

const today = new Date("2026-12-16T00:00:00Z"); // a Wednesday

describe("readPeriod", () => {
  it.each([
    ["pengeluaran bulan lalu", "2026-11-01", "2026-11-30"],
    ["pengeluaran minggu ini", "2026-12-14", "2026-12-16"],
    ["pengeluaran minggu lalu", "2026-12-07", "2026-12-13"],
    ["pengeluaran kemarin", "2026-12-15", "2026-12-15"],
    ["pengeluaran bulan november", "2026-11-01", "2026-11-30"],
    ["spending in march", "2026-03-01", "2026-03-31"],
    ["tahun ini", "2026-01-01", "2026-12-16"],
  ])("%s", (text, from, to) => expect(readPeriod(text, today)).toEqual({ from, to }));
  it("is nothing for this month or no period", () => {
    for (const text of ["pengeluaran bulan ini", "saldo", "beli di indomaret"]) expect(readPeriod(text, today)).toBeNull();
  });
  it("knows a whole month from a part of one", () => {
    expect(isWholeMonth({ from: "2026-11-01", to: "2026-11-30" })).toBe(true);
    expect(isWholeMonth({ from: "2026-12-01", to: "2026-12-16" })).toBe(false);
  });
});
