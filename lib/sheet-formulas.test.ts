import { beforeAll, describe, expect, it, vi } from "vitest";
import type { FieldDef, Schema } from "@mnugrohoe/gsheet-orm";

// lib/sheet-formulas.ts is written by hand: a column name typed wrong there breaks a whole Table column in
// Sheets without any error in the app. These tests hold every formula against the models.
vi.mock("server-only", () => ({}));

let schemas: Map<string, Schema>;
let sheetFormulas: typeof import("./sheet-formulas").sheetFormulas;
let nameLinks: typeof import("./sheet-formulas").nameLinks;

beforeAll(async () => {
  await import("@/features/accounts/account.model");
  await import("@/features/analytics-accounts/analytics-account.model");
  await import("@/features/budgets/budget.model");
  await import("@/features/categories/category.model");
  await import("@/features/debts/debt.model");
  await import("@/features/exchange-rates/exchange-rate.model");
  await import("@/features/recurring/recurring.model");
  await import("@/features/transactions/transaction.model");
  const db = await import("./db");
  schemas = new Map(db.modelRegistry.map((spec) => [spec.name, spec.schema]));
  ({ sheetFormulas, nameLinks } = await import("./sheet-formulas"));
});

/** Every column a model has in the sheet: its fields, `updated_at`, and the id column. */
const columns = (table: string) => new Set([...Object.keys(schemas.get(table) ?? {}), "app_id"]);
/** The formulas of Tables that have a model; asset, maintenance_log and fuel_log get theirs in R3. */
const modelled = () => Object.entries(sheetFormulas).filter(([table]) => schemas.has(table));
const formulaOf = (def: Schema[string]) => (typeof def === "string" ? undefined : (def as FieldDef).formula);

describe("sheet formulas", () => {
  it("sit in the schema of their model", () => {
    for (const [table, fields] of modelled()) {
      for (const [field, def] of Object.entries(fields)) {
        expect(formulaOf(schemas.get(table)![field]!), `${table}.${field}`).toBe(def.formula);
      }
    }
  });

  it("refer only to columns of their own Table ({column})", () => {
    for (const [table, fields] of modelled()) {
      for (const [field, def] of Object.entries(fields)) {
        for (const [, name] of def.formula.matchAll(/\{([A-Za-z_][\w ]*)\}/g)) {
          expect(columns(table).has(name!), `${table}.${field} reads {${name}}`).toBe(true);
        }
      }
    }
  });

  it("read other Tables only by columns they have (table[column])", () => {
    for (const [table, fields] of modelled()) {
      for (const [field, def] of Object.entries(fields)) {
        for (const [, other, column] of def.formula.matchAll(/\b([a-z_]+)\[([a-z_]+)\]/g)) {
          expect(schemas.has(other!), `${table}.${field} reads Table ${other}`).toBe(true);
          expect(columns(other!).has(column!), `${table}.${field} reads ${other}[${column}]`).toBe(true);
        }
      }
    }
  });

  it("start with the app_id guard, so an empty row stays empty", () => {
    for (const [table, fields] of Object.entries(sheetFormulas)) {
      for (const [field, def] of Object.entries(fields)) {
        expect(def.formula.startsWith('=IF({app_id}="";"";'), `${table}.${field}`).toBe(true);
      }
    }
  });

  it("use the in_ID separator, never a comma between arguments", () => {
    for (const fields of Object.values(sheetFormulas)) {
      for (const def of Object.values(fields)) {
        // commas may only appear inside quoted text
        expect(def.formula.replace(/"[^"]*"/g, "")).not.toContain(",");
      }
    }
  });
});

describe("name links (Q101)", () => {
  it("point at name columns with a dropdown of the key Table and an id formula next to them", () => {
    for (const [key, links] of Object.entries(nameLinks)) {
      expect(columns(key).has("name"), key).toBe(true);
      for (const link of links) {
        const def = schemas.get(link.table)?.[link.column] as FieldDef | undefined;
        expect(def?.dropdownFrom, `${link.table}.${link.column}`).toEqual({ table: key, column: "name" });
        const id = schemas.get(link.table)?.[`${link.column}_app_id`];
        expect(formulaOf(id!), `${link.table}.${link.column}_app_id`).toContain(`${key}[app_id]`);
      }
    }
  });

  it("cover every dropdown column, so a rename never misses one", () => {
    const listed = new Set(Object.values(nameLinks).flat().map((l) => `${l.table}.${l.column}`));
    for (const [table, schema] of schemas) {
      for (const [field, def] of Object.entries(schema)) {
        if (typeof def !== "string" && (def as FieldDef).dropdownFrom) expect(listed.has(`${table}.${field}`), `${table}.${field}`).toBe(true);
      }
    }
  });

  it("key Tables have unique names, so a name finds one row", () => {
    for (const key of Object.keys(nameLinks)) {
      expect((schemas.get(key)?.name as FieldDef | undefined)?.unique, key).toBe(true);
    }
  });
});
