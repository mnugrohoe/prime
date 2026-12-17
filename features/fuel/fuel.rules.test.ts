import { describe, expect, it } from "vitest";
import { economy, litersFor, monthSummaries, odometerFloor, totalFor } from "./fuel.rules";

describe("cost and litres", () => {
  it("give each other through the price", () => {
    expect(litersFor(228_000, 12_400)).toBe(18.39);
    expect(totalFor(18.4, 12_400)).toBe(228_160);
  });
});

describe("odometerFloor", () => {
  const readings = [
    { date: new Date("2026-01-10"), km: 1000 },
    { date: new Date("2026-03-10"), km: 3000 },
  ];
  it("is the highest reading on or before the day, so an older entry can still be added", () => {
    expect(odometerFloor(readings, new Date("2026-04-01"))).toBe(3000);
    expect(odometerFloor(readings, new Date("2026-02-01"))).toBe(1000);
    expect(odometerFloor(readings, new Date("2025-12-01"))).toBeNull();
  });
});

describe("economy", () => {
  const fill = (appId: string, odometerKm: number, liters: number, fullTank = true) => ({ appId, odometerKm, liters, fullTank });
  it("starts at the second full tank and counts the partial fills between", () => {
    expect([...economy([fill("a", 1000, 30)])]).toEqual([]);
    expect([...economy([fill("c", 1500, 20), fill("a", 1000, 30), fill("b", 1200, 10, false)])]).toEqual([["c", 16.7]]);
  });
  it("has nothing for partial fills before the first full tank", () => {
    expect([...economy([fill("a", 1000, 5, false), fill("b", 1200, 5, false), fill("c", 1400, 5)])]).toEqual([]);
  });
});

describe("monthSummaries", () => {
  const fill = (appId: string, day: string, odometerKm: number, liters: number, totalCost: number) => ({ appId, date: new Date(day), odometerKm, liters, totalCost, fullTank: true });
  it("sums the cost, the distance from the month before and the full tanks closed in it", () => {
    const months = monthSummaries([fill("c", "2026-02-20", 1500, 6, 60_000), fill("a", "2026-01-05", 1000, 5, 50_000), fill("b", "2026-02-10", 1200, 4, 40_000)]);
    expect(months.get("2026-01")).toEqual({ cost: 50_000, km: 0, perLiter: null });
    expect(months.get("2026-02")).toEqual({ cost: 100_000, km: 500, perLiter: 50 });
  });
});
