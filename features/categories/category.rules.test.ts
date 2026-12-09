import { describe, expect, it } from "vitest";
import { defaultFlags, fullName, isFixed, isGroup, learnKeywords, modeOf, mostUsed, normalizeKeyword, parentProblem, pickable, rollUp, suggestCategory, treeOrder, withChildren, wordsOf, type Category } from "./category.rules";

const category = (appId: string, type: Category["type"], keywords: string[], active = true): Category => ({
  appId,
  name: appId,
  type,
  inReports: true,
  inWealth: true,
  active,
  icon: null,
  parentAppId: null,
  remarks: "",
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

describe("groups (docs/19-CATEGORIES.md)", () => {
  const cat = (appId: string, parentAppId: string | null, type: Category["type"] = "EXPENSE", keywords: string[] = []): Category => ({
    ...category(appId, type, keywords),
    parentAppId,
  });
  const food = cat("food", null);
  const groceries = cat("groceries", "food", "EXPENSE", ["indomaret"]);
  const dining = cat("dining", "food", "EXPENSE", ["makan"]);
  const salary = cat("salary", null, "INCOME");
  const fuel = { ...cat("fuelId", null), name: "Fuel" };
  const all = [food, groceries, dining, salary, fuel];

  it("lets a category go under a top-level, unfixed group of its type only", () => {
    expect(parentProblem({ appId: "dining", name: "dining", type: "EXPENSE" }, "food", all)).toBeNull();
    expect(parentProblem({ appId: null, name: "new", type: "EXPENSE" }, null, all)).toBeNull();
    expect(parentProblem({ appId: "food", name: "food", type: "EXPENSE" }, "food", all)).toBe("self");
    expect(parentProblem({ appId: null, name: "x", type: "INCOME" }, "food", all)).toBe("type");
    expect(parentProblem({ appId: null, name: "x", type: "EXPENSE" }, "groceries", all)).toBe("nested");
    expect(parentProblem({ appId: "food", name: "food", type: "EXPENSE" }, "fuelId", all)).toBe("hasChildren");
    expect(parentProblem({ appId: null, name: "x", type: "EXPENSE" }, "fuelId", all)).toBe("fixed");
    expect(parentProblem({ appId: null, name: "x", type: "EXPENSE" }, "gone", all)).toBe("missing");
  });

  it("offers children, never their group, for new entries and suggestions", () => {
    expect(isGroup(food, all)).toBe(true);
    expect(pickable(all, ["EXPENSE"]).map((c) => c.appId)).toEqual(["groceries", "dining", "fuelId"]);
    expect(suggestCategory("Indomaret", [...all, { ...food, keywords: ["indomaret point"] }], ["EXPENSE"])?.appId).toBe("groceries");
  });

  it("lists each group before its children, and filters a group with them", () => {
    expect(treeOrder([dining, salary, groceries, food]).map((c) => c.appId)).toEqual(["food", "dining", "groceries", "salary"]);
    expect(withChildren(["food"], all).sort()).toEqual(["dining", "food", "groceries"]);
    expect(fullName(dining, all)).toBe("food › dining");
  });

  it("adds children up under their group, largest first", () => {
    const totals = rollUp(new Map([["groceries", 300], ["dining", 500], ["salary", 100], ["food", 50]]), all);
    expect(totals[0]).toEqual({ appId: "food", total: 850, parts: [{ appId: "dining", amount: 500 }, { appId: "groceries", amount: 300 }, { appId: "food", amount: 50 }] });
    expect(totals[1]).toEqual({ appId: "salary", total: 100, parts: [{ appId: "salary", amount: 100 }] });
  });
});

describe("learned keywords", () => {
  const list = [
    category("food", "EXPENSE", ["warteg"]),
    category("fuel", "EXPENSE", []),
    category("salary", "INCOME", []),
    category("old", "EXPENSE", [], false),
  ];
  const rows = (description: string, categoryAppId: string, times: number) =>
    Array.from({ length: times }, () => ({ description, categoryAppId }));

  it("keeps the words worth learning, once each", () =>
    expect(wordsOf("Bayar Shell Pertamina 50000 dan shell")).toEqual(["shell", "pertamina"]));

  it("learns a word that mostly goes to one category", () => {
    const learned = learnKeywords([...rows("Shell Kemang", "fuel", 4), ...rows("shell snack", "food", 1)], list);
    expect(learned.shell).toEqual({ category: "fuel", count: 4 });
    expect(learned.kemang).toEqual({ category: "fuel", count: 4 });
  });

  it("leaves words that are rare, split, in the dictionary or in an archived category", () => {
    const learned = learnKeywords(
      [...rows("toko abc", "food", 2), ...rows("grab", "food", 3), ...rows("grab", "fuel", 3), ...rows("warteg bahari", "food", 3), ...rows("lama", "old", 5)],
      list,
    );
    expect(learned.toko).toBeUndefined();
    expect(learned.grab).toBeUndefined();
    expect(learned.warteg).toBeUndefined();
    expect(learned.bahari).toEqual({ category: "food", count: 3 });
    expect(learned.lama).toBeUndefined();
  });

  it("suggests from learned words only when no keyword matches, for the mode's types", () => {
    const learned = { shell: { category: "fuel", count: 9 }, kemang: { category: "food", count: 2 }, gajian: { category: "salary", count: 5 } };
    expect(suggestCategory("Shell Kemang", list, ["EXPENSE"], learned)?.appId).toBe("fuel");
    expect(suggestCategory("warteg shell", list, ["EXPENSE"], learned)?.appId).toBe("food");
    expect(suggestCategory("gajian", list, ["EXPENSE"], learned)).toBeNull();
    expect(suggestCategory("gajian", list, ["INCOME"], learned)?.appId).toBe("salary");
  });
});
