import { describe, expect, it } from "vitest";
import { smoothPath } from "./smooth-path";

const ys = (path: string) => path.match(/-?[\d.]+,-?[\d.]+/g)!.map((pair) => Number(pair.split(",")[1]));

describe("smoothPath", () => {
  it("passes through every point", () => {
    const path = smoothPath([[0, 10], [50, 80], [100, 20]]);
    expect(path.startsWith("M0,10C")).toBe(true);
    expect(path).toContain(" 50,80C");
    expect(path.endsWith(" 100,20")).toBe(true);
  });

  it("never goes past the highest or lowest point", () => {
    const values = ys(smoothPath([[0, 50], [10, 50], [20, 0], [30, 100], [40, 99], [100, 98]]));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(100);
  });

  it("copes with one point or none", () => {
    expect(smoothPath([[5, 5]])).toBe("M5,5");
    expect(smoothPath([])).toBe("");
  });
});
