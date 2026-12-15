import { describe, expect, it } from "vitest";
import { draftFrom, nextGap, undoneIds, withChoice, type BotReply } from "./assistant.draft";
import type { Reading } from "./assistant.reader";

const reading = (over: Partial<Reading>): Reading => ({
  amount: { kind: "one", value: 25_000 },
  date: { kind: "one", value: "2026-12-15" },
  dateAssumed: true,
  account: { kind: "one", value: { appId: "a", name: "Cash" } },
  category: { kind: "one", value: { appId: "c", name: "Dining" } },
  description: "kopi",
  ...over,
});

describe("draft", () => {
  it("takes only single readings", () => {
    const draft = draftFrom(reading({ account: { kind: "many", values: [{ appId: "a", name: "A" }, { appId: "b", name: "B" }] }, amount: { kind: "none" }, date: { kind: "many", values: ["2026-12-01", "2026-12-02"] } }));
    expect(draft).toMatchObject({ amount: null, date: null, account: null, category: { appId: "c" } });
  });
  it("asks account, then category, then amount, then date", () => {
    expect(nextGap(draftFrom(reading({ account: { kind: "none" }, category: { kind: "none" }, amount: { kind: "none" } })))).toBe("account");
    expect(nextGap(draftFrom(reading({ category: { kind: "none" }, amount: { kind: "none" } })))).toBe("category");
    expect(nextGap(draftFrom(reading({ amount: { kind: "none" } })))).toBe("amount");
    expect(nextGap(draftFrom(reading({ date: { kind: "none" } })))).toBe("date");
    expect(nextGap(draftFrom(reading({})))).toBeNull();
  });
  it("a tapped option fills its field and leaves the rest", () => {
    const draft = withChoice(draftFrom(reading({ account: { kind: "none" } })), "account", { appId: "x", name: "BCA" });
    expect(draft.account).toEqual({ appId: "x", name: "BCA" });
    expect(draft.amount).toBe(25_000);
    expect(nextGap(draft)).toBeNull();
  });
  it("lists the undone ids", () => {
    const replies: BotReply[] = [{ kind: "unknown" }, { kind: "undone", appId: "t1" }];
    expect([...undoneIds(replies)]).toEqual(["t1"]);
  });
});
