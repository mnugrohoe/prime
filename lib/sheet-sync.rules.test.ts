import { describe, expect, it } from "vitest";
import { decide, dropsLookSafe, renamePending, sheetHash, type DbSide, halves, worthSplitting } from "./sheet-sync.rules";
import type { SchemaSpec } from "./data-store.rules";

const schema: SchemaSpec = {
  date: { type: "date" },
  name: { type: "string" },
  amount: { type: "number" },
  readable_id: { type: "string", formula: "=X" },
  updated_at: { type: "date", auto: "update" },
};

describe("sheetHash", () => {
  const row = { date: new Date("2026-12-06T00:00:00.000Z"), name: "BCA", amount: 0.1 + 0.2 };
  it("only counts what a person can type", () =>
    expect(sheetHash({ ...row, readable_id: "x", updated_at: new Date() }, schema)).toBe(sheetHash(row, schema)));
  it("treats empty text as empty and rounds float noise", () =>
    expect(sheetHash({ ...row, name: " ", amount: 0.3 }, schema)).toBe(sheetHash({ ...row, name: null, amount: 0.3 }, schema)));
  it("changes when a value changes", () => expect(sheetHash({ ...row, amount: 1 }, schema)).not.toBe(sheetHash(row, schema)));
});

describe("decide (two-way, newest wins)", () => {
  const t = (iso: string) => new Date(iso);
  const synced = (over: Partial<DbSide> = {}): DbSide => ({
    updatedAt: t("2026-12-06T08:00:00Z"),
    syncedAt: t("2026-12-06T08:00:00Z"),
    sheetHash: "S",
    ownHash: "S",
    ...over,
  });
  const sheet = (hash: string, updatedAt = t("2026-12-06T08:00:00Z")) => ({ hash, updatedAt });

  it("does nothing when both sides match, and waits for a queued change", () => {
    expect(decide(synced(), sheet("S"), false)).toEqual({ do: "none" });
    expect(decide(synced(), sheet("X"), true)).toEqual({ do: "wait" });
  });

  it("brings in a hand edit and a row added by hand", () => {
    expect(decide(synced(), sheet("H"), false)).toEqual({ do: "pull", conflict: false });
    expect(decide(null, sheet("H"), false)).toEqual({ do: "pull", conflict: false });
  });

  it("sends out an app change and a row never copied", () => {
    const changed = synced({ updatedAt: t("2026-12-06T09:00:00Z"), ownHash: "A" });
    expect(decide(changed, sheet("S"), false)).toEqual({ do: "push", conflict: false });
    expect(decide(synced({ syncedAt: null, ownHash: "A" }), null, false)).toEqual({ do: "push", conflict: false });
  });

  it("both changed: the app wins unless the sheet's updated_at says the hand edit is newer", () => {
    const changed = synced({ updatedAt: t("2026-12-06T09:00:00Z"), ownHash: "A" });
    expect(decide(changed, sheet("H"), false)).toEqual({ do: "push", conflict: true });
    expect(decide(changed, sheet("H", t("2026-12-06T10:00:00Z")), false)).toEqual({ do: "pull", conflict: true });
    // raised, but still older than the app's change
    expect(decide(changed, sheet("H", t("2026-12-06T08:30:00Z")), false)).toEqual({ do: "push", conflict: true });
  });

  it("both changed to the same values: nothing to do", () =>
    expect(decide(synced({ updatedAt: t("2026-12-06T09:00:00Z"), ownHash: "H" }), sheet("H"), false)).toEqual({ do: "none" }));

  it("a row gone from the spreadsheet was deleted by hand, unless the app changed it since", () => {
    expect(decide(synced(), null, false)).toEqual({ do: "drop" });
    expect(decide(synced({ updatedAt: t("2026-12-06T09:00:00Z") }), null, false)).toEqual({ do: "push", conflict: false });
  });

  it("without a stored hash, compares the spreadsheet with the row itself", () => {
    expect(decide(synced({ sheetHash: null, ownHash: "S" }), sheet("S"), false)).toEqual({ do: "none" });
    expect(decide(synced({ sheetHash: null, ownHash: "S" }), sheet("H"), false)).toEqual({ do: "pull", conflict: false });
  });
});

describe("dropsLookSafe", () => {
  it("lets a few hand deletes through", () => {
    expect(dropsLookSafe(0, 0)).toBe(true);
    expect(dropsLookSafe(4, 10)).toBe(true);
    expect(dropsLookSafe(20, 100)).toBe(true);
  });
  it("stops a spreadsheet that reads empty or loses too much at once", () => {
    expect(dropsLookSafe(10, 10)).toBe(false);
    expect(dropsLookSafe(30, 100)).toBe(false);
  });
});

describe("a queued rename", () => {
  const links = { category: [{ table: "transaction" }, { table: "budget" }], account: [{ table: "transaction" }] };
  it("holds the pull of every tab that holds the name, until it reaches the spreadsheet", () => {
    expect(renamePending("transaction", ["category"], links)).toBe(true);
    expect(renamePending("category", ["category"], links)).toBe(true);
    expect(renamePending("budget", ["account"], links)).toBe(false);
    expect(renamePending("transaction", [], links)).toBe(false);
  });
});

describe("worthSplitting", () => {
  it("splits when a row may be at fault", () => {
    expect(worthSplitting({ code: "VALIDATION" })).toBe(true);
    expect(worthSplitting({ code: "UNIQUE" })).toBe(true);
    expect(worthSplitting({ code: "SHARD" })).toBe(true);
    expect(worthSplitting(new TypeError("x"))).toBe(true);
  });
  it("waits when every row would fail alike", () => {
    expect(worthSplitting({ code: "API" })).toBe(false);
    expect(worthSplitting({ code: "SCHEMA" })).toBe(false);
    expect(worthSplitting({ code: "CONFIG" })).toBe(false);
  });
});

describe("halves", () => {
  it("cuts a list in two, the larger half first", () => {
    expect(halves([1, 2, 3, 4, 5])).toEqual([[1, 2, 3], [4, 5]]);
    expect(halves([1, 2])).toEqual([[1], [2]]);
  });
});
