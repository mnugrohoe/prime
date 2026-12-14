import { describe, expect, it } from "vitest";
import { treemap } from "./dashboard.rules";

describe("treemap", () => {
  it("gives each value its share of the area, inside the box, without overlap", () => {
    const values = [6, 6, 4, 3, 2, 2, 1];
    const boxes = treemap(values, 1.5);
    boxes.forEach((b, i) => {
      expect((b.width * b.height) / 10_000).toBeCloseTo(values[i]! / 24);
      expect(b.x + b.width).toBeLessThanOrEqual(100.000001);
      expect(b.y + b.height).toBeLessThanOrEqual(100.000001);
      for (const c of boxes.slice(i + 1)) {
        const x = Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x);
        const y = Math.min(b.y + b.height, c.y + c.height) - Math.max(b.y, c.y);
        expect(x > 0.000001 && y > 0.000001).toBe(false);
      }
    });
  });

  it("draws a small value with at least the minimum share", () => {
    const [large, small] = treemap([999, 1], 2, 0.1);
    const share = (b: { width: number; height: number }) => (b.width * b.height) / 10_000;
    expect(share(small!)).toBeCloseTo(100 / 1099);
    expect(share(large!)).toBeCloseTo(999 / 1099);
  });

  it("fills the box with one value and leaves zero empty", () => {
    expect(treemap([0, 5], 2)).toEqual([
      { x: 0, y: 0, width: 0, height: 0 },
      { x: 0, y: 0, width: 100, height: 100 },
    ]);
    expect(treemap([], 2)).toEqual([]);
  });
});
