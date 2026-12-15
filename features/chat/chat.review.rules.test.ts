import { describe, expect, it } from "vitest";
import { fallbackLines, misses, review, type EventRow } from "./chat.review.rules";

const at = (s: string) => new Date(`2026-12-15T10:00:${s}Z`);
const ev = (kind: string, id: string | null = null, sec = "00", detail: string | null = null): EventRow => ({ kind, detail, transactionAppId: id, at: at(sec) });

describe("review", () => {
  it("counts replies and the follow-ups apart", () => {
    const r = review([ev("answer"), ev("unknown"), ev("saved", "a"), ev("undone", "a"), ev("repeat")], []);
    expect(r).toMatchObject({ replies: 3, unknown: 1, saved: 1, undone: 1, repeated: 1 });
  });
  it("sees a save edited or deleted later, but not one the chat itself fixed or undid", () => {
    const events = [ev("saved", "edited"), ev("saved", "gone"), ev("saved", "undid"), ev("undone", "undid"), ev("saved", "fixed"), ev("corrected", "fixed"), ev("saved", "same")];
    const late = new Date("2026-12-15T11:00:00Z");
    const r = review(events, [
      { appId: "edited", updatedAt: late },
      { appId: "fixed", updatedAt: late },
      { appId: "same", updatedAt: at("03") },
    ]);
    expect(r.editedLater).toBe(1);
    expect(r.deletedLater).toBe(1);
  });
});

describe("misses", () => {
  it("lists the phrases the bot answered with unknown, most often first", () => {
    const lines = [
      { author: "member" as const, text: "Beli  Pulsa" },
      { author: "bot" as const, unknown: true },
      { author: "member" as const, text: "beli pulsa" },
      { author: "bot" as const, unknown: true },
      { author: "member" as const, text: "saldo" },
      { author: "bot" as const },
      { author: "member" as const, text: "xyz" },
      { author: "bot" as const, unknown: true },
    ];
    expect(misses(lines)).toEqual([{ phrase: "beli pulsa", count: 2 }, { phrase: "xyz", count: 1 }]);
  });
});

describe("fallbackLines", () => {
  const row = (reason: string, outcome: string, verdict: string | null = null) => ({ reason, outcome, verdict, tokensIn: 10, tokensOut: 2 });
  it("counts per reason: guesses taken, others chosen, waiting, and calls that were no use", () => {
    const lines = fallbackLines([
      row("category_none", "valid", "accepted"),
      row("category_none", "valid", "chose_other"),
      row("category_none", "valid"),
      row("category_none", "timeout"),
      row("no_route", "not_a_transaction"),
    ]);
    expect(lines[0]).toEqual({ reason: "category_none", calls: 4, read: 3, accepted: 1, other: 1, waiting: 1, failed: 1, tokens: 48 });
    expect(lines[1]).toMatchObject({ reason: "no_route", calls: 1, failed: 1 });
  });
});
