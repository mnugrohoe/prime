import { describe, expect, it } from "vitest";
import { addActions, matchesWords, pickMatches, queryWords } from "./search.rules";

describe("queryWords", () => {
  it("needs two letters, folds case and accents", () => {
    expect(queryWords("a")).toEqual([]);
    expect(queryWords("  ")).toEqual([]);
    expect(queryWords("Café  Bengkel")).toEqual(["cafe", "bengkel"]);
  });
});

describe("matchesWords", () => {
  it("wants every word somewhere in the fields", () => {
    expect(matchesWords(["honda", "b1234"], ["Honda Beat", "B1234XYZ"])).toBe(true);
    expect(matchesWords(["honda", "yamaha"], ["Honda Beat", null])).toBe(false);
    expect(matchesWords([], ["anything"])).toBe(false);
  });
});

describe("pickMatches", () => {
  const items = ["Bengkel Jaya", "Ahass Bengkel", "Toko Bangunan", "Bengkel Abadi"].map((name) => ({ name }));
  it("puts names that start with the first word first, then by name, and caps the count", () => {
    expect(pickMatches(items, ["bengkel"], (v) => [v.name]).map((v) => v.name)).toEqual(["Bengkel Abadi", "Bengkel Jaya", "Ahass Bengkel"]);
    expect(pickMatches(items, ["bengkel"], (v) => [v.name], 2)).toHaveLength(2);
  });
});

describe("addActions", () => {
  it("open the entry form on Transactions", () => {
    expect(addActions.map((a) => a.url)).toEqual(["/transactions?add=EXPENSE", "/transactions?add=INCOME", "/transactions?add=TRANSFER"]);
  });
});
