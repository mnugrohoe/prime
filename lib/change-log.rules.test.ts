import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fieldChanges } from "./change-log.rules";
import { sheetFormulas } from "./sheet-formulas";

// sheet-formulas is server-only; the formulas themselves are plain data
vi.mock("server-only", () => ({}));

describe("fieldChanges", () => {
  it("shows what an update changed, the name instead of its id", () => {
    expect(fieldChanges({ amount: 5, category: "Food", category_app_id: "a" }, { amount: 7, category: "Fuel", category_app_id: "b" })).toEqual([
      { field: "amount", from: "5", to: "7" },
      { field: "category", from: "Food", to: "Fuel" },
    ]);
  });

  it("lists what a created row holds, without empty or technical columns", () => {
    expect(fieldChanges(null, { app_id: "x", description: "Bike", debt_app_id: null, updated_at: "now", parent_app_id: "p" })).toEqual([
      { field: "description", from: null, to: "Bike" },
      { field: "parent_app_id", from: null, to: "p" },
    ]);
  });
});

describe("the change_log trigger", () => {
  it("leaves every formula column of a tab out of the comparison", () => {
    const sql = readFileSync("prisma/migrations/0005_change_log/migration.sql", "utf8");
    for (const [tab, fields] of Object.entries(sheetFormulas)) {
      // link ids are formulas in the sheet but the truth in the table, so they are kept
      const formulas = Object.keys(fields).filter((field) => !field.endsWith("_app_id"));
      if (!formulas.length) continue;
      expect(sql).toContain(`when 'data_${tab}' then '${formulas.map((f) => `''${f}''`).join(", ")}'`);
    }
  });
});
