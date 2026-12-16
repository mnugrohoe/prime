import { describe, expect, it } from "vitest";
import { nearestStation, rounded, validPosition } from "./station.rules";

describe("nearestStation", () => {
  const answer = {
    elements: [
      { lat: -6.205, lon: 106.8, tags: { name: "SPBU Jauh" } },
      { center: { lat: -6.2001, lon: 106.8 }, tags: { brand: "Shell" } },
      { lat: -6.2, lon: 106.8, tags: {} },
    ],
  };
  it("takes the closest one with a name or brand, points and areas alike", () => {
    expect(nearestStation(answer, -6.2, 106.8)).toBe("Shell");
  });
  it("has nothing for an empty or unexpected answer", () => {
    expect(nearestStation({ elements: [] }, -6.2, 106.8)).toBeNull();
    expect(nearestStation("busy", -6.2, 106.8)).toBeNull();
    expect(nearestStation(null, -6.2, 106.8)).toBeNull();
  });
});

describe("position", () => {
  it("is rounded to about 100 m and must be on the globe", () => {
    expect(rounded(-6.200349)).toBe(-6.2);
    expect(validPosition(-6.2, 106.8)).toBe(true);
    expect(validPosition(91, 0)).toBe(false);
    expect(validPosition(Number.NaN, 0)).toBe(false);
  });
});
