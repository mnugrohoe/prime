import { describe, expect, it } from "vitest";
import { GSheetDB, type Schema } from "@mnugrohoe/gsheet-orm";
import { MemoryDriver } from "@mnugrohoe/gsheet-orm/testing";
import { copyLists, fingerprint, listColumns, type ListModel } from "./sheet-lists.rules";

// One memory Table per spreadsheet and list; a missing source list fails only that list.
function world(main: Partial<Record<string, Record<string, unknown>[]>>) {
  const db = new GSheetDB();
  const drivers = new Map<string, MemoryDriver>();
  const models = new Map<string, ListModel>();
  const writes: string[] = [];
  const modelFor = (table: string, schema: Schema, spreadsheetId: string) => {
    const key = `${spreadsheetId}/${table}`;
    if (!models.has(key)) {
      if (spreadsheetId === "main" && !main[table]) {
        models.set(key, { findMany: async () => Promise.reject(new Error(`no ${table}`)), delete: async () => 0, importMany: async () => [] });
      } else {
        const driver = new MemoryDriver({ header: ["app_id", ...Object.keys(schema)] });
        drivers.set(key, driver);
        const model = db.model(table, schema, { driver, idColumn: "app_id" }) as unknown as ListModel;
        models.set(key, {
          findMany: () => model.findMany(),
          delete: (w) => (writes.push(`delete ${key}`), model.delete(w)),
          importMany: (rows) => (writes.push(`import ${key} ${rows.length}`), model.importMany(rows)),
        });
      }
    }
    return models.get(key)!;
  };
  return { modelFor, writes, models };
}

const lists = {
  category: [
    { id: "c1", name: "Groceries", type: "EXPENSE" },
    { id: "c2", name: "Salary", type: "INCOME" },
  ],
  account: [{ id: "a1", name: "BCA", curr: "IDR" }],
  analytics_account: [],
  recurring: [{ id: "r1", name: "Internet" }],
  debt: [],
  exchange_rate: [{ id: "x1", code: "USD", rate: 16200 }],
};

async function seed(w: ReturnType<typeof world>) {
  for (const [table, rows] of Object.entries(lists)) {
    if (rows.length) await w.modelFor(table, listColumns[table as keyof typeof listColumns], "main").importMany(rows);
  }
  w.writes.length = 0;
}

describe("copyLists", () => {
  it("copies every list into each older spreadsheet with the same ids, then leaves matching copies alone", async () => {
    const w = world(lists);
    await seed(w);
    const first = await copyLists(w.modelFor, "main", ["y2025"]);
    expect(first.failed).toEqual([]);
    expect(first.copied.map((c) => `${c.table}:${c.rows}`)).toEqual(["category:2", "account:1", "recurring:1", "exchange_rate:1"]);
    expect(first.unchanged).toBe(2); // the empty lists match their empty copies
    const copy = await w.modelFor("category", listColumns.category, "y2025").findMany();
    expect(fingerprint(copy, ["name", "type"])).toBe(fingerprint(lists.category, ["name", "type"]));

    w.writes.length = 0;
    const again = await copyLists(w.modelFor, "main", ["y2025"]);
    expect(again.copied).toEqual([]);
    expect(again.unchanged).toBe(6);
    expect(w.writes).toEqual([]);
  });

  it("replaces a copy that differs, such as a renamed category or a hand edit in the copy", async () => {
    const w = world(lists);
    await seed(w);
    await copyLists(w.modelFor, "main", ["y2025"]);
    const main = await w.modelFor("category", listColumns.category, "main").findMany();
    // rename in the main spreadsheet
    const m = w.models.get("main/category")!;
    await m.delete({});
    await m.importMany(main.map((r) => (r.id === "c1" ? { ...r, name: "Food" } : r)));
    w.writes.length = 0;
    const result = await copyLists(w.modelFor, "main", ["y2025"]);
    expect(result.copied).toEqual([{ spreadsheetId: "y2025", table: "category", rows: 2 }]);
    expect(w.writes).toEqual(["delete y2025/category", "import y2025/category 2"]);
    const names = (await w.modelFor("category", listColumns.category, "y2025").findMany()).map((r) => r.name).sort();
    expect(names).toEqual(["Food", "Salary"]);
  });

  it("never empties a filled copy from an empty list", async () => {
    const w = world(lists);
    await seed(w);
    await copyLists(w.modelFor, "main", ["y2025"]);
    await w.models.get("main/account")!.delete({});
    w.writes.length = 0;
    const result = await copyLists(w.modelFor, "main", ["y2025"]);
    expect(result.failed).toEqual([{ spreadsheetId: "y2025", table: "account", reason: expect.stringContaining("copy was kept") }]);
    expect(w.writes).toEqual([]);
    expect(await w.modelFor("account", listColumns.account, "y2025").findMany()).toHaveLength(1);
  });

  it("reports a list it cannot read for every spreadsheet and goes on with the others", async () => {
    const withoutDebt: Partial<typeof lists> = { ...lists };
    delete withoutDebt.debt;
    const w = world(withoutDebt);
    await seed(w);
    const result = await copyLists(w.modelFor, "main", ["y2024", "y2025"]);
    expect(result.failed.map((f) => `${f.table}:${f.spreadsheetId}`)).toEqual(["debt:y2024", "debt:y2025"]);
    expect(result.copied).toHaveLength(8);
  });
});
