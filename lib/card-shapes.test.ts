import { describe, expect, it } from "vitest";
import { logoShapes } from "./card-shapes";

type Point = [number, number];

/** The outline of a path made of M, C (one curve per command), V and Z, as a polygon. */
function outline(d: string): Point[] {
  const tokens = d.match(/[MCVZ]|-?\d*\.?\d+/g)!;
  const points: Point[] = [];
  let at: Point = [0, 0];
  for (let i = 0; i < tokens.length; ) {
    const command = tokens[i++];
    const num = () => Number(tokens[i++]);
    if (command === "M") at = [num(), num()];
    else if (command === "V") at = [at[0], num()];
    else if (command === "C") {
      const [p1, p2, p3]: Point[] = [[num(), num()], [num(), num()], [num(), num()]];
      const p0 = at;
      for (let s = 1; s <= 60; s++) {
        const t = s / 60;
        const u = 1 - t;
        points.push([
          u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
          u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
        ]);
      }
      at = p3;
      continue;
    }
    if (command !== "Z") points.push(at);
  }
  return points;
}

function inside([x, y]: Point, polygon: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

describe("logoShapes", () => {
  it.each(logoShapes.map((d, i) => [i, d] as const))("shape %i covers the logo's whole place", (_, d) => {
    const polygon = outline(d);
    for (let x = 8; x <= 88; x += 2) for (let y = 16; y <= 56; y += 2) expect(inside([x, y], polygon), `${x},${y}`).toBe(true);
  });

  it.each(logoShapes.map((d, i) => [i, d] as const))("shape %i stays clear of the balance and above the middle row", (_, d) => {
    const polygon = outline(d);
    // x 0 is 8 px left of the place; the balance ends 12 px left of it
    expect(Math.min(...polygon.map((p) => p[0]))).toBeGreaterThanOrEqual(1);
    expect(Math.max(...polygon.map((p) => p[1]))).toBeLessThanOrEqual(80);
  });
});
