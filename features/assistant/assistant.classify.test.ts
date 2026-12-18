import { describe, expect, it } from "vitest";
import { classify, features, train, type TrainRow } from "./assistant.classify";

const rows = (category: string, lines: string[]): TrainRow[] => lines.map((description) => ({ description, categoryAppId: category }));
const history = [
  ...rows("food", ["Kopi susu", "Kopi hitam", "Makan siang", "Makan malam", "Nasi goreng", "Bakso", "Kopi gula aren", "Mie ayam", "Sate ayam", "Roti"]),
  ...rows("transport", ["Bensin motor", "Bensin pertamax", "Parkir mall", "Parkir kantor", "Gojek ke kantor", "Tol", "Bensin", "Grab"]),
  ...rows("bills", ["Listrik PLN", "Air PDAM", "Internet indihome"]),
];

describe("classifier", () => {
  it("splits a line into words and pieces of words", () => {
    expect(features("Kopi")).toContain("w:kopi");
    expect(features("Kopi")).toContain("c:^ko");
  });
  it("says nothing with too little history", () => {
    expect(classify(train(history.slice(0, 5)), "kopi")).toBeNull();
  });
  it("guesses the category of a known word", () => {
    const guess = classify(train(history), "kopi susu gula");
    expect(guess?.categoryAppId).toBe("food");
    expect(guess!.probability).toBeGreaterThan(0.8);
  });
  it("still guesses through a typo", () => {
    expect(classify(train(history), "bensn")?.categoryAppId).toBe("transport");
  });
  it("says nothing for words it has never seen", () => {
    expect(classify(train(history), "zzqx")).toBeNull();
  });
});
