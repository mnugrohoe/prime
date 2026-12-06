import { describe, expect, it } from "vitest";
import {
  checkNewRow,
  checkValues,
  dataTable,
  editableFields,
  fromDbRow,
  nameLinkFields,
  toDbRow,
  whereToFilters,
  type SchemaSpec,
} from "./data-store.rules";

const schema: SchemaSpec = {
  date: { type: "date", required: true },
  person: { type: "string", required: true, enum: ["Suami", "Istri"] },
  category: { type: "string", dropdownFrom: { table: "category", column: "name" }, required: true },
  type: { type: "string", formula: "=X" },
  amount: { type: "number", required: true },
  active: { type: "boolean", default: true },
  category_app_id: { type: "string", formula: "=Y" },
  updated_at: { type: "date", auto: "update" },
};

describe("data table rows", () => {
  it("names the table", () => expect(dataTable("category_keyword")).toBe("data_category_keyword"));

  it("keeps only what a person types in the spreadsheet", () =>
    expect(editableFields(schema)).toEqual(["date", "person", "category", "amount", "active"]));

  it("stores days as text, times in full, id as app_id, and drops keys outside the schema", () =>
    expect(
      toDbRow(
        { id: "a1", date: new Date("2026-12-06T00:00:00.000Z"), updated_at: new Date("2026-12-06T00:00:00.000Z"), amount: 5, extra: 1, person: "" },
        schema,
      ),
    ).toEqual({ app_id: "a1", date: "2026-12-06", updated_at: "2026-12-06T00:00:00.000Z", amount: 5, person: null }));

  it("reads rows back as the model gives them: Dates at 00:00 UTC, numbers, null for empty", () => {
    const row = fromDbRow({ app_id: "a1", date: "2026-12-06", amount: "12.5", person: "", updated_at: "2026-12-06T08:30:00+00:00" }, schema);
    expect(row.id).toBe("a1");
    expect(row.date).toEqual(new Date("2026-12-06T00:00:00.000Z"));
    expect(row.amount).toBe(12.5);
    expect(row.person).toBeNull();
    expect(row.category).toBeNull();
    expect((row.updated_at as Date).toISOString()).toBe("2026-12-06T08:30:00.000Z");
  });

  it("finds the links the sheet looks up by name", () =>
    expect(nameLinkFields(schema)).toEqual([{ field: "category", idField: "category_app_id", table: "category" }]));
});

describe("where to filters", () => {
  it("turns values, null, dates and operators into filters", () =>
    expect(
      whereToFilters(
        {
          id: { in: ["a", "b"] },
          person: "Suami",
          category: null,
          date: { gte: new Date("2026-01-01T00:00:00.000Z"), lt: new Date("2026-02-01T00:00:00.000Z") },
        },
        schema,
      ),
    ).toEqual([
      { op: "in", column: "app_id", value: ["a", "b"] },
      { op: "eq", column: "person", value: "Suami" },
      { op: "is", column: "category", value: null },
      { op: "gte", column: "date", value: "2026-01-01" },
      { op: "lt", column: "date", value: "2026-02-01" },
    ]));

  it("matches text without case, escaping the wildcards", () =>
    expect(whereToFilters({ category: { contains: "50%_off" } }, schema)).toEqual([
      { op: "ilike", column: "category", value: "%50\\%\\_off%" },
    ]));

  it("refuses unknown fields, operators and predicates", () => {
    expect(() => whereToFilters({ nope: 1 }, schema)).toThrow(/unknown field/);
    expect(() => whereToFilters({ amount: { between: 1 } }, schema)).toThrow(/unknown operator/);
    expect(() => whereToFilters((() => true) as never, schema)).toThrow(/predicate/);
  });
});

describe("checks before a write", () => {
  it("fills defaults and requires what the model requires", () => {
    expect(checkNewRow({ date: new Date(), person: "Istri", category: "Food", amount: 1 }, schema).active).toBe(true);
    expect(() => checkNewRow({ person: "Istri", category: "Food", amount: 1 }, schema)).toThrow(/"date" is required/);
  });

  it("refuses a value outside the enum, a computed field, and clearing a required field", () => {
    expect(() => checkValues({ person: "Kids" }, schema, false)).toThrow(/person/);
    expect(() => checkValues({ type: "INCOME" }, schema, false)).toThrow(/computed/);
    expect(() => checkValues({ amount: null }, schema, false)).toThrow(/"amount" is required/);
    expect(() => checkValues({ active: false }, schema, false)).not.toThrow();
  });
});
