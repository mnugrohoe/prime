import { describe, expect, it } from "vitest";
import { costInMonth, costPerKm } from "./vehicle.rules";

const spend = (date: string, cost: number, km: number | null) => ({ date: new Date(date), cost, km });

describe("vehicle costs", () => {
  const entries = [spend("2026-11-30", 100_000, 1000), spend("2026-12-05", 150_000, 1200), spend("2026-12-10", 50_000, null), spend("2026-12-15", 200_000, 1500)];
  it("adds this month's entries", () => {
    expect(costInMonth(entries, new Date("2026-12-16"))).toBe(400_000);
  });
  it("divides what was paid after the first reading by the distance", () => {
    expect(costPerKm(entries)).toBe(700);
  });
  it("needs two different readings", () => {
    expect(costPerKm([entries[0]!])).toBeNull();
    expect(costPerKm([])).toBeNull();
  });
});
