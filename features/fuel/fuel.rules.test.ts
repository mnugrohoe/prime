import { describe, expect, it } from "vitest";
import { economy, fillStats, isMilestone, litersFor, monthSummaries, odometerConflict, stationVisits, totalFor, unusualTanks } from "./fuel.rules";

describe("cost and litres", () => {
  it("give each other through the price", () => {
    expect(litersFor(228_000, 12_400)).toBe(18.39);
    expect(totalFor(18.4, 12_400)).toBe(228_160);
  });
});

describe("odometerConflict", () => {
  const readings = [
    { date: new Date("2026-01-10"), km: 1000 },
    { date: new Date("2026-03-10"), km: 3000 },
  ];
  it("names the reading a figure clashes with, before or after its day", () => {
    expect(odometerConflict(readings, new Date("2026-04-01"), 2999)).toMatchObject({ code: "lower", reading: { km: 3000 } });
    expect(odometerConflict(readings, new Date("2026-02-01"), 3500)).toMatchObject({ code: "higher", reading: { km: 3000 } });
    expect(odometerConflict(readings, new Date("2026-02-01"), 2000)).toBeNull();
    expect(odometerConflict(readings, new Date("2025-12-01"), 500)).toBeNull();
  });
});

describe("habits from the full tanks", () => {
  const fill = (n: number, km: number, liters: number) => ({ appId: `f${n}`, date: new Date(Date.UTC(2026, 0, 1 + n * 7)), odometerKm: km, liters, totalCost: liters * 10_000, fullTank: true });
  const steady = [0, 1, 2, 3, 4].map((n) => fill(n, 1000 + n * 200, 4));
  it("gives the routine, the estimate and the newest tank against the ones before", () => {
    const stats = fillStats(steady);
    expect(stats.routine).toEqual({ kmPerFill: 200, daysPerFill: 7, costPerKm: 200, monthlyCost: 171_000 });
    expect(stats.next).toEqual({ date: new Date(Date.UTC(2026, 1, 5)), km: 2000 });
    expect(stats.latest).toEqual({ perLiter: 50, average: 50, of: 3, km: 200, costPerKm: 200 });
  });
  it("is not moved by one tiny fill, which is marked and never counted", () => {
    const fills = [...steady, fill(5, 1801, 0.5)];
    expect([...unusualTanks(fills)]).toEqual(["f5"]);
    expect(fillStats(fills).routine?.kmPerFill).toBe(200);
    expect(fillStats(fills).next?.km).toBe(2001);
    expect(fillStats(fills).latest).toBeNull();
    expect(monthSummaries(fills).get("2026-02")?.perLiter).toBeNull();
  });
  it("says nothing on too little history", () => {
    expect(fillStats(steady.slice(0, 3))).toMatchObject({ routine: null, next: null });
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

describe("stationVisits", () => {
  it("counts each fill at its own station from the first, whatever the case", () => {
    const fill = (appId: string, day: string, gasStation: string) => ({ appId, date: new Date(day), gasStation });
    // newest first, as the history gives them
    const nth = stationVisits([fill("d", "2026-03-01", "SPBU Pamulang"), fill("c", "2026-02-01", ""), fill("b", "2026-01-15", "spbu pamulang"), fill("a", "2026-01-01", "SPBU Pamulang")]);
    expect([nth.get("a"), nth.get("b"), nth.get("c"), nth.get("d")]).toEqual([1, 2, undefined, 3]);
  });
  it("gives a badge every 25th", () => {
    expect([10, 24, 25, 40, 50, 75].map(isMilestone)).toEqual([false, false, true, false, true, true]);
  });
});
