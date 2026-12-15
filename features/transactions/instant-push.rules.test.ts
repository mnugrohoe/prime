import { describe, expect, it } from "vitest";
import { INSTANT_WINDOW_MS, instantCutoff, withoutRecent } from "./instant-push.rules";

describe("instant notice window", () => {
  it("cuts off ten minutes back", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(now.getTime() - instantCutoff(now).getTime()).toBe(INSTANT_WINDOW_MS);
    expect(instantCutoff(now, 60_000).toISOString()).toBe("2026-12-15T09:59:00.000Z");
  });
  it("leaves out who was told recently and keeps the order of the rest", () => {
    expect(withoutRecent(["a", "b", "c"], new Set(["b"]))).toEqual(["a", "c"]);
    expect(withoutRecent(["a"], new Set())).toEqual(["a"]);
    expect(withoutRecent([], new Set(["a"]))).toEqual([]);
  });
});
