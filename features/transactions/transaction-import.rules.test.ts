import { describe, expect, it } from "vitest";
import { calendarDate } from "@/lib/dates";
import {
  checkImportRows,
  excelSerialToDate,
  importWrites,
  looksLikeXlsx,
  markDuplicates,
  readAmount,
  readDate,
  readPerson,
  zipUnpackedSize,
  type ImportContext,
  type RawImportRow,
} from "./transaction-import.rules";

const ctx: ImportContext = {
  accounts: [
    { appId: "a-cimb", name: "CIMB", currency: "IDR", active: true },
    { appId: "a-cash", name: "Cash Istri", currency: "IDR", active: true },
    { appId: "a-usd", name: "CIMB USD", currency: "USD", active: true },
    { appId: "a-old", name: "Old", currency: "IDR", active: false },
  ],
  categories: [
    { appId: "c-food", name: "Food & Beverage", type: "EXPENSE", active: true },
    { appId: "c-salary", name: "Salary", type: "INCOME", active: true },
    { appId: "c-out", name: "Transfer Out", type: "TRANSFER_OUT", active: true },
    { appId: "c-in", name: "Transfer In", type: "TRANSFER_IN", active: true },
  ],
  personLabels: { Suami: "Husband", Istri: "Wife", Bersama: "Shared", Kids: "Kids" },
  format: "id",
};

const row = (line: number, cells: Partial<RawImportRow["cells"]>): RawImportRow => ({
  line,
  cells: { date: null, person: null, account: null, category: null, toAccount: null, amount: null, description: null, ...cells },
});

describe("cell readers", () => {
  it("reads dates from a date cell, an Excel serial and text", () => {
    expect(readDate(new Date(Date.UTC(2026, 11, 4)))).toEqual(calendarDate(2026, 12, 4));
    expect(excelSerialToDate(46360)).toEqual(calendarDate(2026, 12, 4));
    expect(readDate("2026-12-04")).toEqual(calendarDate(2026, 12, 4));
    expect(readDate("04/12/2026")).toEqual(calendarDate(2026, 12, 4));
    expect(readDate("31/02/2026")).toBeNull();
    expect(readDate(null)).toBeNull();
  });

  it("reads positive amounts only, with Rp and grouping", () => {
    expect(readAmount(9701300, "id")).toBe(9701300);
    expect(readAmount("Rp 1.500.000", "id")).toBe(1500000);
    expect(readAmount("1,500,000.50", "en")).toBe(1500000.5);
    expect(readAmount(-50000, "id")).toBeNull();
    expect(readAmount("-50.000", "id")).toBeNull();
    expect(readAmount("10+5", "id")).toBeNull();
    expect(readAmount(1.234, "id")).toBeNull();
    expect(readAmount(0, "id")).toBeNull();
  });

  it("reads a person by its stored value or label, in any case", () => {
    expect(readPerson("istri", ctx.personLabels)).toBe("Istri");
    expect(readPerson(" Wife ", ctx.personLabels)).toBe("Istri");
    expect(readPerson("Nobody", ctx.personLabels)).toBeNull();
  });
});

describe("checkImportRows", () => {
  it("accepts an entry and a transfer", () => {
    const [entry, transfer] = checkImportRows(
      [
        row(2, { date: "2026-12-05", person: "Shared", account: "cimb", category: "food & beverage", amount: 65450, description: "SSB" }),
        row(3, { date: "2026-11-11", person: "Istri", account: "CIMB", toAccount: "Cash Istri", amount: "200.000" }),
      ],
      ctx,
    );
    expect(entry).toMatchObject({ line: 2, kind: "entry", accountAppId: "a-cimb", categoryAppId: "c-food", amount: 65450, problems: [] });
    expect(transfer).toMatchObject({ kind: "transfer", accountAppId: "a-cimb", toAccountAppId: "a-cash", amount: 200000, problems: [] });
  });

  it("names every problem of a row", () => {
    const [a, b, c, d] = checkImportRows(
      [
        row(2, { date: "soon", person: "X", account: "Old", category: "Transfer Out", amount: -1 }),
        row(3, { date: "2026-12-05", person: "Suami", account: "CIMB", category: "Salary", toAccount: "Cash Istri", amount: 1 }),
        row(4, { date: "2026-12-05", person: "Suami", account: "CIMB", toAccount: "CIMB USD", amount: 1 }),
        row(5, { date: "2026-12-05", person: "Suami", account: "CIMB", amount: 1, description: "x".repeat(201) }),
      ],
      ctx,
    );
    expect(a!.problems).toEqual(["date", "person", "account", "category", "amount"]);
    expect(b!.problems).toEqual(["both"]);
    expect(c!.problems).toEqual(["currencies"]);
    expect(d!.problems).toEqual(["neither", "description"]);
  });

  it("refuses a group category, as the entry form does (A1)", () => {
    const grouped: ImportContext = {
      ...ctx,
      categories: [...ctx.categories, { appId: "c-home", name: "Home", type: "EXPENSE", active: true }, { appId: "c-rent", name: "Rent", type: "EXPENSE", active: true, parentAppId: "c-home" }],
    };
    const [group, child] = checkImportRows(
      [
        row(2, { date: "2026-12-05", person: "Suami", account: "CIMB", category: "Home", amount: 1 }),
        row(3, { date: "2026-12-05", person: "Suami", account: "CIMB", category: "Rent", amount: 1 }),
      ],
      grouped,
    );
    expect(group!.problems).toEqual(["category"]);
    expect(child!.problems).toEqual([]);
  });
});

describe("markDuplicates", () => {
  const typeOf = (id: string) => ctx.categories.find((c) => c.appId === id)?.type;
  const rows = checkImportRows(
    [
      row(2, { date: "2026-12-05", person: "Istri", account: "CIMB", category: "Food & Beverage", amount: 38000 }),
      row(3, { date: "2026-12-05", person: "Istri", account: "CIMB", category: "Food & Beverage", amount: 38000 }),
      row(4, { date: "2026-12-05", person: "Istri", account: "CIMB", toAccount: "Cash Istri", amount: 100000 }),
      row(5, { date: "2026-12-05", person: "Istri", account: "CIMB", category: "Salary", amount: 100000 }),
    ],
    ctx,
  );
  const saved = [
    { date: calendarDate(2026, 12, 5), account_app_id: "a-cimb", category_app_id: "c-food", amount: 38000 },
    { date: calendarDate(2026, 12, 5), account_app_id: "a-cimb", category_app_id: "c-out", amount: 100000 },
  ];

  it("matches each saved row once, by direction", () => {
    expect(markDuplicates(rows, saved, typeOf).map((r) => r.duplicate)).toEqual([true, false, true, false]);
  });
});

describe("importWrites", () => {
  const rows = checkImportRows(
    [
      row(2, { date: "2026-12-05", person: "Istri", account: "CIMB", category: "Food & Beverage", amount: 38000, description: "OVO" }),
      row(3, { date: "2026-12-04", person: "Istri", account: "CIMB", toAccount: "Cash Istri", amount: 100000 }),
    ],
    ctx,
  );

  it("writes one row per entry and two per transfer, sharing a group", () => {
    const writes = importWrites(rows, { out: "c-out", in: "c-in" }, () => "g-1", false);
    expect(writes).toHaveLength(3);
    expect(writes[0]).toMatchObject({ category_app_id: "c-food", group_id: null, description: "OVO", date: calendarDate(2026, 12, 5) });
    expect(writes[1]).toMatchObject({ account_app_id: "a-cimb", category_app_id: "c-out", group_id: "g-1", amount: 100000, description: null });
    expect(writes[2]).toMatchObject({ account_app_id: "a-cash", category_app_id: "c-in", group_id: "g-1" });
  });

  it("leaves out duplicates unless asked", () => {
    const marked = rows.map((r, i) => ({ ...r, duplicate: i === 0 }));
    expect(importWrites(marked, { out: "c-out", in: "c-in" }, () => "g", false)).toHaveLength(2);
    expect(importWrites(marked, { out: "c-out", in: "c-in" }, () => "g", true)).toHaveLength(3);
  });
});

describe("file checks", () => {
  /** A zip with one stored entry of `size` declared bytes. */
  function zip(size: number): Uint8Array {
    const name = new TextEncoder().encode("a.xml");
    const local = new Uint8Array(30 + name.length);
    new DataView(local.buffer).setUint32(0, 0x04034b50, true);
    local.set(name, 30);
    const central = new Uint8Array(46 + name.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint32(24, size, true);
    c.setUint16(28, name.length, true);
    central.set(name, 46);
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(10, 1, true);
    e.setUint32(16, local.length, true);
    return new Uint8Array([...local, ...central, ...end]);
  }

  it("knows a zip by its first bytes and reads its unpacked size", () => {
    expect(looksLikeXlsx(zip(10))).toBe(true);
    expect(looksLikeXlsx(new TextEncoder().encode("date,amount"))).toBe(false);
    expect(zipUnpackedSize(zip(123_456))).toBe(123_456);
    expect(zipUnpackedSize(new Uint8Array(40))).toBeNull();
  });
});
