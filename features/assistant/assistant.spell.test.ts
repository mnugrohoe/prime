import { describe, expect, it } from "vitest";
import { guessWord } from "./assistant.spell";

const words = new Map([["kopi", 40], ["makan", 90], ["bensin", 20], ["cash", 200], ["gopay", 30], ["indomaret", 50], ["sate", 3], ["date", 1]]);

describe("guessWord", () => {
  it.each([["kpoi", "kopi"], ["mkn", "makan"], ["bnsin", "bensin"], ["csh", "cash"], ["gopey", "gopay"], ["indomart", "indomaret"], ["kopo", "kopi"]])("%s is %s", (typed, word) => {
    expect(guessWord(typed, words)).toBe(word);
  });
  it("leaves a word it knows, and one that is far from all", () => {
    for (const word of ["sate", "kopi", "pompa", "ab"]) expect(guessWord(word, words)).toBeNull();
  });
});
