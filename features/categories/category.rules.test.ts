import { describe, expect, it } from "vitest";
import { defaultFlags, isFixed, modeOf, mostUsed, normalizeKeyword, suggestCategory, type Category } from "./category.rules";

const category = (appId: string, type: Category["type"], keywords: string[], active = true): Category => ({
  appId,
  name: appId,
  type,
  inReports: true,
  inWealth: true,
  active,
  keywords,
});

describe("fixed categories and flags", () => {
  it("knows the categories the app relies on", () => {
    expect(isFixed("Transfer Out")).toBe(true);
    expect(isFixed("Groceries")).toBe(false);
  });
  it("leaves office rows out of wealth and reports, transfers out of reports", () => {
    expect(defaultFlags("OFFICE_EXPENSE")).toEqual({ inReports: false, inWealth: false });
    expect(defaultFlags("TRANSFER_IN")).toEqual({ inReports: false, inWealth: true });
    expect(defaultFlags("EXPENSE")).toEqual({ inReports: true, inWealth: true });
  });
  it("maps each type to its entry mode", () => {
    expect(modeOf("TRANSFER_OUT")).toBe("TRANSFER");
    expect(modeOf("OFFICE_INCOME")).toBe("OFFICE");
    expect(modeOf("INCOME")).toBe("INCOME");
  });
});

describe("suggestCategory", () => {
  const list = [
    category("shop", "EXPENSE", ["indomaret"]),
    category("snack", "EXPENSE", ["indomaret point"]),
    category("salary", "INCOME", ["gaji"]),
    category("old", "EXPENSE", ["bensin"], false),
  ];
  it("lets the longest keyword win", () =>
    expect(suggestCategory("Kopi di Indomaret  Point", list, ["EXPENSE"])?.appId).toBe("snack"));
  it("only looks at the given types", () => expect(suggestCategory("gaji bulan ini", list, ["EXPENSE"])).toBeNull());
  it("skips inactive categories", () => expect(suggestCategory("bensin", list, ["EXPENSE"])).toBeNull());
  it("returns null for an empty description", () => expect(suggestCategory("  ", list, ["EXPENSE"])).toBeNull());
  it("normalises keywords", () => expect(normalizeKeyword("  Indomaret   Point ")).toBe("indomaret point"));
});

describe("mostUsed", () => {
  const list = [
    category("a", "EXPENSE", []),
    category("b", "EXPENSE", []),
    category("c", "EXPENSE", []),
    category("d", "INCOME", []),
    category("e", "EXPENSE", [], false),
  ];
  it("orders by use, then name, and drops unused, inactive and other types", () =>
    expect(mostUsed(list, { a: 2, b: 5, c: 2, d: 9, e: 9 }, ["EXPENSE"]).map((c) => c.appId)).toEqual(["b", "a", "c"]));
  it("stops at the limit", () => expect(mostUsed(list, { a: 1, b: 2, c: 3 }, ["EXPENSE"], 2)).toHaveLength(2));
});
