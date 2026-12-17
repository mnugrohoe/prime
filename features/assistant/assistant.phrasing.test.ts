import { describe, expect, it } from "vitest";
import { readChange } from "./assistant.correct";
import { optionNamed, routeMessage, type ReaderContext } from "./assistant.reader";
import { isCorrection } from "./assistant.words";

// Phrasings the dictionary once missed (2026-12-17).

const account = (name: string, remarks?: string) => ({ appId: name, name, active: true, remarks });
const category = (name: string, keywords: string[]) => ({ appId: name, name, fullName: name, type: "EXPENSE", active: true, keywords, group: false });
const context: ReaderContext = {
  today: new Date("2026-12-17T00:00:00Z"),
  accounts: [account("CIMB"), account("BCA"), account("BIBIT III", "Dana Darurat")],
  categories: [category("Dining Out", ["makan", "jajan"]), category("Groceries", ["beras"]), category("Internet & Phone", ["pulsa", "internet"])],
  learned: {},
};

describe("correcting", () => {
  it("hears a correction however it starts", () => {
    for (const text of ["bukan, kategorinya groceries", "kategorinya harusnya internet", "itu masuk groceries ya", "eh salah kategori", "masukin ke groceries", "nominalnya 50rb bukan 40rb"]) expect(isCorrection(text), text).toBe(true);
  });
  it("leaves entries and transfers alone", () => {
    for (const text of ["itu gaji masuk 5jt", "masukin ke bca 100rb", "pindahin ke bca", "beli bukan main 20rb", "bukan"]) expect(isCorrection(text), text).toBe(false);
  });
  it("takes the new value, not the one after bukan", () => {
    expect(readChange("nominalnya 50rb bukan 40rb", context)).toEqual({ amount: 50_000 });
    expect(readChange("itu internet bukan beras", context)).toMatchObject({ category: { name: "Internet & Phone" } });
  });
});

describe("asking", () => {
  const tool = (text: string) => {
    const route = routeMessage(text, context);
    return route?.kind === "tool" ? route.tool : null;
  };
  it("tells what is left from what was spent", () => {
    for (const text of ["jatah jajan tinggal berapa", "masih bisa jajan berapa", "duit makan sisa berapa"]) expect(tool(text), text).toBe("get_budget_left");
    expect(tool("udah jajan berapa")).toBe("get_spending");
  });
  it("finds the other questions", () => {
    expect(tool("paling banyak kemana duitnya")).toBe("get_spending");
    expect(tool("belum bayar apa aja")).toBe("get_bills_due");
    expect(tool("barusan catat apa")).toBe("recent_transactions");
    expect(routeMessage("dana darurat berapa", context)).toMatchObject({ tool: "get_balances", input: { account: "BIBIT III" } });
  });
});

describe("a typed category", () => {
  const options = [{ appId: "b", name: "Family & Kids › Baby & Kids" }, { appId: "e", name: "Family & Kids › Education" }, { appId: "g", name: "Groceries" }];
  it("ignores the words around it and takes the start of a word", () => {
    expect(optionNamed("masuk groceries aja", options)?.appId).toBe("g");
    expect(optionNamed("grocer", options)?.appId).toBe("g");
    expect(optionNamed("kids", options)?.appId).toBe("b");
  });
});
