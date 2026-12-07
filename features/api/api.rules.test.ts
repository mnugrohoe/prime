import { describe, expect, it } from "vitest";
import { bulkStatus, idsOf, itemsOf, jsonDates, limitOf, listParam, merged, numberParam, retryAfter, statusOf } from "./api.rules";

const q = (text: string) => new URLSearchParams(text);

describe("statuses", () => {
  it("maps each code to its HTTP status", () => {
    expect(statusOf("VALIDATION")).toBe(422);
    expect(statusOf("UNAUTHENTICATED")).toBe(401);
    expect(statusOf("LINKED")).toBe(409);
    expect(statusOf("RATE_LIMITED")).toBe(429);
    expect(statusOf("SHEETS_BUSY")).toBe(503);
    expect(statusOf("STORAGE")).toBe(500);
  });

  it("is 200 when all went, 207 when some did, the first error's when none did", () => {
    const good = { index: 0, ok: true as const, data: null };
    const bad = { index: 1, ok: false as const, error: { code: "NOT_FOUND" as const, message: "gone" } };
    expect(bulkStatus([good, good])).toBe(200);
    expect(bulkStatus([good, bad])).toBe(207);
    expect(bulkStatus([bad, bad])).toBe(404);
  });
});

describe("bodies", () => {
  it("reads one item or many", () => {
    expect(itemsOf({ a: 1 })).toEqual({ bulk: false, items: [{ a: 1 }] });
    expect(itemsOf([{ a: 1 }, { a: 2 }])).toEqual({ bulk: true, items: [{ a: 1 }, { a: 2 }] });
    expect(itemsOf([])).toHaveProperty("error");
    expect(itemsOf(Array(201).fill({}))).toHaveProperty("error");
    expect(itemsOf("text")).toHaveProperty("error");
    expect(itemsOf(null)).toHaveProperty("error");
  });

  it("takes ids from the query or the body, once each", () => {
    expect(idsOf(q("ids=a,b,a"), undefined)).toEqual(["a", "b"]);
    expect(idsOf(q(""), { ids: ["x"] })).toEqual(["x"]);
    expect(idsOf(q(""), undefined)).toHaveProperty("error");
    expect(idsOf(q(""), { ids: [1] })).toHaveProperty("error");
  });

  it("sends a PATCH's fields over the current ones, never the appId", () => {
    expect(merged({ name: "A", amount: 1 }, { amount: 2, appId: "other" })).toEqual({ value: { name: "A", amount: 2 } });
    expect(merged({ name: "A" }, [1])).toHaveProperty("error");
  });
});

describe("query", () => {
  it("reads lists, numbers and the page size", () => {
    expect(listParam(q("x=a,b&x=c"), "x")).toEqual(["a", "b", "c"]);
    expect(listParam(q(""), "x")).toBeUndefined();
    expect(numberParam(q("min=10.5"), "min")).toBe(10.5);
    expect(numberParam(q("min=abc"), "min")).toBeNaN();
    expect(limitOf(q(""))).toBe(50);
    expect(limitOf(q("limit=200"))).toBe(200);
    expect(limitOf(q("limit=201"))).toHaveProperty("error");
    expect(limitOf(q("limit=1.5"))).toHaveProperty("error");
  });

  it("counts the seconds to the next minute", () => {
    expect(retryAfter(new Date("2026-12-07T10:00:45Z"))).toBe(15);
    expect(retryAfter(new Date("2026-12-07T10:00:00Z"))).toBe(60);
  });
});

describe("dates", () => {
  it("writes calendar dates as days and other times in full", () => {
    const day = new Date("2026-12-07T00:00:00Z");
    const at = new Date("2026-12-07T10:11:12Z");
    expect(JSON.parse(JSON.stringify({ date: day, startDate: day, updatedAt: at, endDate: null }, jsonDates))).toEqual({
      date: "2026-12-07",
      startDate: "2026-12-07",
      updatedAt: "2026-12-07T10:11:12.000Z",
      endDate: null,
    });
  });
});
