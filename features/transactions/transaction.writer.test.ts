import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryModel } from "@/test/memory-store";
import type { TransactionWrite } from "./transaction.rules";

// The one write path for transaction rows (audit A1, A2): every caller gets the same after-save effects.
vi.mock("server-only", () => ({}));
const fx = vi.hoisted(() => ({ calls: [] as string[], later: [] as (() => unknown)[], model: null as unknown }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => fx.later.push(fn) }));
vi.mock("@/lib/sheets-cache", () => ({ sheetsChanged: () => fx.calls.push("sheets") }));
vi.mock("@/features/accounts", () => ({ historyChanged: () => fx.calls.push("history") }));
vi.mock("./instant-push", () => ({ pushInstant: async (by: string) => fx.calls.push(`push:${by}`) }));
vi.mock("./transaction.sheet", () => ({ toSheetWrites: async (rows: unknown[]) => rows }));
vi.mock("./transaction.model", () => ({ transactionModel: async () => fx.model }));

const { addRows, afterWrite } = await import("./transaction.writer");

const write = (amount: number): TransactionWrite => ({
  date: new Date("2026-12-17"),
  person: "Suami",
  category_app_id: "cat1",
  account_app_id: "acc1",
  amount,
  description: null,
  recurring_app_id: null,
  debt_app_id: null,
  analytics_account_app_id: null,
  group_id: null,
});

let store: ReturnType<typeof memoryModel>;
beforeEach(() => {
  store = memoryModel();
  fx.model = store;
  fx.calls = [];
  fx.later = [];
});

describe("transaction writer", () => {
  it("adds all rows in one write and returns their ids", async () => {
    const ids = await addRows([write(10), write(20)]);
    expect(ids).toHaveLength(2);
    expect(store.rows.map((r) => (r as Record<string, unknown>).amount)).toEqual([10, 20]);
    expect(store.rows.map((r) => r.id)).toEqual(ids);
  });

  it("clears the caches after every write, and tells the others only for a save by hand", async () => {
    await addRows([write(10)]);
    expect(fx.calls).toEqual(["sheets", "history"]);
    expect(fx.later).toHaveLength(0);

    fx.calls = [];
    await addRows([write(10)], { by: "u1" });
    expect(fx.calls).toEqual(["sheets", "history"]);
    await fx.later[0]();
    expect(fx.calls).toEqual(["sheets", "history", "push:u1"]);
  });

  it("puts a log's source on every row", async () => {
    await addRows([write(5)], { extra: { source_type: "FUEL_LOG", source_app_id: "f1" } });
    expect(store.rows[0]).toMatchObject({ amount: 5, source_type: "FUEL_LOG", source_app_id: "f1" });
  });

  it("writes nothing and clears nothing for no rows", async () => {
    expect(await addRows([])).toEqual([]);
    expect(store.rows).toHaveLength(0);
    expect(fx.calls).toEqual([]);
  });

  it("afterWrite alone clears the caches for an edit or a delete", () => {
    afterWrite();
    expect(fx.calls).toEqual(["sheets", "history"]);
  });
});
