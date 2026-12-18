import { describe, expect, it } from "vitest";
import { patternPenalty, shapeOf, signature } from "./assistant.shape";
import type { ReaderContext } from "./assistant.reader";

const acc = (name: string) => ({ appId: name, name, active: true });
const cat = (name: string, keywords: string[]) => ({ appId: name, name, fullName: name, type: "EXPENSE", active: true, keywords, group: false });
const context = {
  today: new Date("2026-12-18"),
  accounts: ["BCA", "Cash Istri", "CIMB", "Mandiri"].map(acc),
  categories: [cat("Dining", ["kopi", "makan"]), cat("Fuel", ["bensin"])],
  learned: {},
} as unknown as ReaderContext;
const sig = (text: string) => signature(shapeOf(text, context));

describe("shapeOf", () => {
  it("names how a message is typed, with no word or figure left", () => {
    expect(sig("kopi 25rb cash")).toBe("CAT AMT ACC");
    expect(sig("kopi 25rb cimb")).toBe("CAT AMT ACC");
    expect(sig("saldo cimb")).toBe("ASK ACC");
    expect(sig("bensin 50.000 bca kemarin")).toBe("CAT AMT ACC DATE");
  });
  it("counts a number and its unit once, and unknown words in a row once", () => {
    expect(sig("kopi 25 rb")).toBe("CAT AMT");
    expect(sig("beli sesuatu yang aneh 20rb")).toBe("ADD W AMT");
  });
  it("tells a question word from a buying word", () => {
    expect(sig("kenapa kopi 25rb")).toBe("WHY CAT AMT");
    expect(sig("hapus kopi")).toBe("FIX CAT");
  });
});

describe("patternPenalty", () => {
  const entry = ["transaction"];
  it("takes nothing off a plain entry, a question or a to-do", () => {
    expect(patternPenalty(shapeOf("kopi 25rb cimb", context), entry).points).toBe(0);
    expect(patternPenalty(shapeOf("saldo cimb", context), ["tool"]).points).toBe(0);
  });
  it("takes points off an entry that carries a question", () => {
    const out = patternPenalty(shapeOf("kenapa kopi 25rb", context), entry);
    expect(out.points).toBe(-30);
    expect(out.reasons).toEqual(["question_with_amount"]);
  });
  it("takes points off an entry that is also a lookup, and one read as two kinds", () => {
    expect(patternPenalty(shapeOf("bayar tagihan listrik 300rb", context), entry).points).toBe(-15);
    expect(patternPenalty(shapeOf("kopi 25rb", context), ["transaction", "tool"]).points).toBe(-30);
  });
});
