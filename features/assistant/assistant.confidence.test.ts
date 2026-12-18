import { describe, expect, it } from "vitest";
import { CONFIDENCE_MIN, confidenceOf } from "./assistant.confidence";
import type { Reading, Route } from "./assistant.reader";

const named = { appId: "a", name: "Cash" };
const reading = (over: Partial<Reading> = {}): Route => ({
  kind: "transaction",
  reading: { amount: { kind: "one", value: 25000 }, date: { kind: "none" }, dateAssumed: true, account: { kind: "one", value: named }, category: { kind: "one", value: named }, description: "Kopi", ...over },
});

describe("confidenceOf", () => {
  it("is 0 with no route and high for small talk and a plain question", () => {
    expect(confidenceOf(null)).toBe(0);
    expect(confidenceOf({ kind: "smalltalk", topic: "hello" })).toBe(95);
    expect(confidenceOf({ kind: "tool", tool: "get_bills_due", input: {} })).toBe(90);
  });
  it("drops under the limit when a question asks for more than a figure", () => {
    expect(confidenceOf({ kind: "tool", tool: "get_bills_due", input: {} }, true)).toBeLessThan(CONFIDENCE_MIN);
  });
  it("is 100 for an entry read in full and sure enough with an account left unsaid", () => {
    expect(confidenceOf(reading())).toBe(100);
    expect(confidenceOf(reading({ account: { kind: "none" } }))).toBeGreaterThanOrEqual(CONFIDENCE_MIN);
  });
  it("falls under the limit with no category the dictionary knows, and recovers when the past knows it", () => {
    const none = reading({ category: { kind: "none" } });
    expect(confidenceOf(none)).toBeLessThan(CONFIDENCE_MIN);
    expect(confidenceOf(none, false, { category: true })).toBeGreaterThanOrEqual(CONFIDENCE_MIN);
  });
  it("counts a classifier guess by how sure it is", () => {
    const none = reading({ category: { kind: "none" }, account: { kind: "none" } });
    expect(confidenceOf(none, false, { category: false, guess: 1 })).toBeGreaterThanOrEqual(CONFIDENCE_MIN);
    expect(confidenceOf(none, false, { category: false, guess: 0.3 })).toBeLessThan(CONFIDENCE_MIN);
  });
  it("falls under the limit with no amount", () => {
    expect(confidenceOf(reading({ amount: { kind: "none" } }))).toBeLessThan(CONFIDENCE_MIN);
  });
});
