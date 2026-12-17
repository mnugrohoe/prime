import { describe, expect, it } from "vitest";
import { matches, memoryModel } from "./memory-store";

// The test store keeps to what the app expects of a model (lib/data-store.ts StoreModel).
type S = { name: { type: "string" }; n: { type: "number" } };
const seed = () => memoryModel<S>([
  { id: "a", name: "apple", n: 3 },
  { id: "b", name: "banana", n: 1 },
  { id: "c", name: "cherry", n: 2 },
] as never);

describe("memory store", () => {
  it("filters with values, operators and functions", () => {
    const row = { id: "x", name: "kiwi", n: 5 };
    expect(matches(row, { name: "kiwi" })).toBe(true);
    expect(matches(row, { n: { gte: 5, lt: 6 } })).toBe(true);
    expect(matches(row, { n: { in: [1, 2] } })).toBe(false);
    expect(matches(row, { name: { startsWith: "ki" } })).toBe(true);
    expect(matches(row, (r) => r.n > 9)).toBe(false);
  });

  it("finds, orders, pages and counts", async () => {
    const m = seed();
    expect((await m.findMany({ orderBy: { field: "n" } })).map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect((await m.findMany({ orderBy: { field: "n", dir: "desc" }, limit: 1, offset: 1 })).map((r) => r.id)).toEqual(["c"]);
    expect(await m.count({ n: { gt: 1 } })).toBe(2);
    expect(await m.findById("zz")).toBeNull();
  });

  it("creates with new ids, updates and deletes", async () => {
    const m = seed();
    const made = await m.createMany([{ name: "date", n: 4 }, { name: "elder", n: 5 }] as never);
    expect(new Set(made.map((r) => r.id)).size).toBe(2);
    expect(made.every((r) => !["a", "b", "c"].includes(r.id))).toBe(true);
    expect((await m.updateById("a", { n: 9 } as never))?.n).toBe(9);
    expect(await m.update({ n: { lt: 3 } }, { name: "small" } as never)).toHaveLength(2);
    expect(await m.delete({ name: "small" })).toBe(2);
    expect(await m.deleteById("a")).toBe(true);
    expect(await m.deleteById("a")).toBe(false);
    expect(m.rows.map((r) => r.name)).toEqual(["date", "elder"]);
  });

  it("hands out copies, so a caller cannot change a row by mistake", async () => {
    const m = seed();
    const row = (await m.findById("a"))!;
    row.n = 100;
    expect((await m.findById("a"))!.n).toBe(3);
  });
});
