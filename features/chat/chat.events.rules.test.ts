import { describe, expect, it } from "vitest";
import { isRepeat, replyEvent, replyEvents, shouldPause } from "./chat.events.rules";

describe("replyEvent", () => {
  it("keeps the kind and one detail, never a value", () => {
    expect(replyEvent({ kind: "unknown" })).toEqual({ kind: "unknown", detail: null, transactionAppId: null });
    expect(replyEvent({ kind: "answer", tool: "get_balances", data: { totalIdr: 5 } })).toEqual({ kind: "answer", detail: "get_balances", transactionAppId: null });
    expect(replyEvent({ kind: "undone", appId: "t1" })).toMatchObject({ kind: "undone", transactionAppId: "t1" });
    expect(replyEvent({ kind: "corrected", appId: "t1", field: "category", name: "Dining" })).toEqual({ kind: "corrected", detail: "category", transactionAppId: "t1" });
    expect(JSON.stringify(replyEvent({ kind: "saved", appId: "t1", amount: 25000, currency: "IDR", date: "2026-12-15", account: "Cash", category: "Dining", description: "kopi" }))).not.toContain("25000");
  });
});

describe("isRepeat", () => {
  const prior = { text: "Kopi  25rb cash", at: "2026-12-15T10:00:00Z" };
  it("sees the same words again within a minute", () => {
    expect(isRepeat(prior, "kopi 25rb CASH", Date.parse("2026-12-15T10:00:40Z"))).toBe(true);
  });
  it("ignores a later or different message", () => {
    expect(isRepeat(prior, "kopi 25rb cash", Date.parse("2026-12-15T10:02:00Z"))).toBe(false);
    expect(isRepeat(prior, "saldo", Date.parse("2026-12-15T10:00:10Z"))).toBe(false);
    expect(isRepeat(undefined, "saldo", 0)).toBe(false);
  });
});

describe("replyEvents", () => {
  const item = (appId: string) => ({ appId, amount: 1, currency: "IDR", date: "2026-12-15", account: "A", category: "C", description: "d" });
  it("a list save is one saved event per transaction, so each one joins its own edits", () => {
    expect(replyEvents({ kind: "savedMany", items: [item("t1"), item("t2")] })).toEqual([
      { kind: "saved", detail: "many", transactionAppId: "t1" },
      { kind: "saved", detail: "many", transactionAppId: "t2" },
    ]);
  });
  it("undoing a list is one undone event per transaction; one reply is one event", () => {
    expect(replyEvents({ kind: "undone", appId: "t1", appIds: ["t1", "t2"] })).toHaveLength(2);
    expect(replyEvents({ kind: "unknown" })).toEqual([replyEvent({ kind: "unknown" })]);
  });
});

describe("shouldPause", () => {
  it("pauses after three failures in a row, not before and not past a good call", () => {
    expect(shouldPause(["error", "timeout", "error"])).toBe(true);
    expect(shouldPause(["error", "error"])).toBe(false);
    expect(shouldPause(["error", "valid", "error"])).toBe(false);
    expect(shouldPause(["capped", "capped", "capped"])).toBe(false);
  });
});
