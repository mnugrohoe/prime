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
    const found = [...features("Kopi susu", 25_000).keys()];
    expect(found).toEqual(expect.arrayContaining(["w:kopi", "c:^ko", "b:kopi_susu", "$15"]));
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
  it("uses the amount when the words fit two categories", () => {
    const lines = Array.from({ length: 12 }, (_, i) => [
      { description: "Shopee", categoryAppId: "snack", amount: 20_000 + i * 500 },
      { description: "Shopee", categoryAppId: "furniture", amount: 2_000_000 + i * 50_000 },
    ]).flat();
    const model = train(lines);
    expect(classify(model, "shopee", 22_000)?.categoryAppId).toBe("snack");
    expect(classify(model, "shopee", 2_100_000)?.categoryAppId).toBe("furniture");
  });
  it("is not sure of a word two categories share evenly", () => {
    const model = train([...rows("a", Array(12).fill("Tokopedia")), ...rows("b", Array(12).fill("Tokopedia"))]);
    expect(classify(model, "tokopedia")!.probability).toBeLessThan(0.7);
  });
  it("gives the same guess every time, and the next best after it", () => {
    const [first, second] = [classify(train(history), "kopi"), classify(train(history), "kopi")];
    expect(first).toEqual(second);
    expect(first!.others).toHaveLength(2);
  });
  it("says nothing for words it has never seen", () => {
    expect(classify(train(history), "zzqx", 25_000)).toBeNull();
  });
});
