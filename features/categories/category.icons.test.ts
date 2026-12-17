import { describe, expect, it } from "vitest";
import { categoryIcon, defaultCategoryIcon } from "./category.icons";

describe("defaultCategoryIcon", () => {
  it("never returns a built-in of plain objects for a category name", () => {
    for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
      expect(typeof defaultCategoryIcon(name, "EXPENSE")).toBe("string");
      expect(defaultCategoryIcon(name, "EXPENSE")).toBe("tag");
      expect(categoryIcon({ name, type: "INCOME", icon: null })).toBe("wallet");
    }
  });
});
