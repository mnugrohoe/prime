import { describe, expect, it } from "vitest";
import { fixedCategories, normalizeKeyword } from "./category.rules";
import { planArchive, planCategories, planFixed, planGroups, planMoves } from "./category.plan";
import { destinationOf, hasWord } from "./category.restructure";
import { categoryInputSchema } from "./category.schema";

// The target set must be one the app accepts (docs/19-CATEGORIES.md), and the moves must stay in a type.

const all = [...planGroups.map((g) => ({ ...g, keywords: [] as string[], parent: undefined })), ...planCategories];
const typeOf = (name: string) => all.find((c) => c.name === name)?.type ?? fixedCategories[name];
const keywordsOf = (name: string) => [
  ...(planCategories.find((c) => c.name === name)?.keywords ?? []),
  ...(planFixed.find((c) => c.name === name)?.keywords ?? []),
];

describe("the category plan", () => {
  it("has unique names that do not take a fixed name, except the fixed Fuel", () => {
    const names = all.map((c) => c.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const c of all) if (c.name in fixedCategories) expect(c.name).toBe("Fuel");
  });

  it("puts every category under a group of its type, one level deep", () => {
    for (const c of planCategories) {
      if (!c.parent) continue;
      const group = planGroups.find((g) => g.name === c.parent);
      expect(group, c.name).toBeDefined();
      expect(group!.type, c.name).toBe(c.type);
    }
  });

  it("passes the category form's own check", () => {
    for (const c of [...planCategories, ...planFixed.map((f) => ({ ...f, type: fixedCategories[f.name]!, keywords: f.keywords ?? [] }))]) {
      const parsed = categoryInputSchema.safeParse({ name: c.name, type: c.type, inReports: true, inWealth: true, remarks: c.remarks, keywords: c.keywords });
      expect(parsed.success, c.name).toBe(true);
    }
    for (const g of planGroups) expect(g.remarks.length, g.name).toBeLessThanOrEqual(300);
  });

  it("gives each keyword to one category per type, already normalised", () => {
    const seen = new Map<string, string>();
    const owners = [...planCategories, ...planFixed.map((f) => ({ name: f.name, type: fixedCategories[f.name]!, keywords: f.keywords ?? [] }))];
    for (const c of owners) {
      for (const keyword of c.keywords) {
        expect(keyword, c.name).toBe(normalizeKeyword(keyword));
        const key = `${c.type}:${keyword}`;
        expect(seen.get(key), `${keyword} in ${c.name}`).toBeUndefined();
        seen.set(key, c.name);
      }
    }
  });

  it("moves rows only between categories of one type", () => {
    for (const rule of planMoves) {
      expect(typeOf(rule.from), rule.from).toBeDefined();
      for (const to of rule.to) expect(typeOf(to), `${rule.from} → ${to}`).toBe(typeOf(rule.from));
    }
    for (const name of planArchive) expect(all.some((c) => c.name === name)).toBe(false);
  });
});

describe("where a row goes", () => {
  const rule = (from: string) => planMoves.find((r) => r.from === from)!;

  it("finds whole words only", () => {
    expect(hasWord("bayar tol cipali", "tol")).toBe(true);
    expect(hasWord("beli botol minum", "tol")).toBe(false);
    expect(hasWord("tol", "tol")).toBe(true);
  });

  it("moves by the longest keyword, and keeps a row its own category's keyword holds", () => {
    expect(destinationOf("Belanja bulanan Superindo", rule("Dining Out"), keywordsOf)).toBe("Groceries");
    expect(destinationOf("es buah", rule("Dining Out"), keywordsOf)).toBeNull();
    expect(destinationOf("Makan siang", rule("Dining Out"), keywordsOf)).toBeNull();
    expect(destinationOf("Pertamax vario", rule("Ride-hailing & Transit"), keywordsOf)).toBe("Fuel");
    expect(destinationOf("Tol Jagorawi", rule("Ride-hailing & Transit"), keywordsOf)).toBe("Parking & Tolls");
    expect(destinationOf("Grab ke kantor", rule("Ride-hailing & Transit"), keywordsOf)).toBeNull();
    expect(destinationOf("Ganti oli beat", rule("Ride-hailing & Transit"), keywordsOf)).toBe("Vehicle Service & Parts");
    expect(destinationOf("Zakat fitrah", rule("Gifts & Social"), keywordsOf)).toBe("Charity & Religious");
    expect(destinationOf("Cicilan BTN", rule("Renovation"), keywordsOf)).toBe("Mortgage & Rent");
    expect(destinationOf("Opening balance BCA", rule("Adjustment In"), keywordsOf)).toBe("Opening Balance");
    expect(destinationOf("", rule("Dining Out"), keywordsOf)).toBeNull();
  });
});
