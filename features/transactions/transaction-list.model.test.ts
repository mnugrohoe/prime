import { describe, expect, it } from "vitest";
import type { TransactionType } from "@/lib/domain";
import type { Account } from "@/features/accounts/account.rules";
import type { Category } from "@/features/categories/category.rules";
import { listModel, readGroupBy } from "./transaction-list.model";
import { toListRows } from "./transaction.view";
import type { Transaction } from "./transaction.rules";

// The transactions list's names, order and group headers (audit A5), without React.
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const category = (appId: string, name: string, type: TransactionType) => ({ appId, name, type }) as Category;
const account = (appId: string, name: string, currency: Account["currency"] = "IDR") => ({ appId, name, currency }) as Account;
const lookups = {
  categories: [category("food", "Food", "EXPENSE"), category("pay", "Salary", "INCOME"), category("out", "Out", "TRANSFER_OUT"), category("in", "In", "TRANSFER_IN")],
  accounts: [account("bca", "BCA"), account("cash", "Cash"), account("usd", "Wise", "USD")],
  rates: { USD: 16_000 },
  today: "2026-12-17",
  locale: "en-GB",
};
const words = { people: { Suami: "Husband", Istri: "Wife", Bersama: "Shared", Kids: "Kids" }, today: "Today", yesterday: "Yesterday", transferOf: "Transfer", splitOf: "Split ({count})" };
let n = 0;
const tx = (over: Partial<Transaction>): Transaction => ({
  appId: `t${++n}`,
  date: utc(2026, 12, 17),
  person: "Suami",
  categoryAppId: "food",
  accountAppId: "bca",
  amount: 10_000,
  description: "",
  recurringAppId: null,
  debtAppId: null,
  analyticsAccountAppId: null,
  groupId: null,
  sourceType: null,
  sourceAppId: null,
  updatedAt: null,
  ...over,
});
const model = listModel(lookups, words);
const rowsOf = (list: Transaction[]) => toListRows(list, model.typeOf, (id) => model.accountById.get(id)?.currency);

describe("transaction list model", () => {
  it("names a transfer by its accounts and files it under the account the money left", () => {
    const [row] = rowsOf([
      tx({ categoryAppId: "in", accountAppId: "cash", groupId: "g1" }),
      tx({ categoryAppId: "out", accountAppId: "bca", groupId: "g1" }),
    ]);
    expect(model.titleOf(row)).toBe("Transfer");
    expect(model.accountLine(row)).toBe("BCA → Cash");
    expect(model.accountOfRow(row)).toBe("bca");
    expect(model.categoryOf(row)).toBeUndefined();
  });

  it("leaves the account off the second line when the list groups by account", () => {
    const [row] = rowsOf([tx({ description: "Lunch" })]);
    expect(model.secondLineOf(row, ["date"])).toBe("Lunch · BCA");
    expect(model.secondLineOf(row, ["account"])).toBe("Lunch");
  });

  it("groups by day with today's label, counting income minus expense in IDR", () => {
    const rows = rowsOf([
      tx({ amount: 50_000 }),
      tx({ categoryAppId: "pay", amount: 200_000 }),
      tx({ date: utc(2026, 12, 16), accountAppId: "usd", amount: 2 }),
    ]);
    const sorted = model.sortForGroups(rows, ["date"]);
    const { headerBefore } = model.groupHeaders(sorted, ["date"], new Set());
    const headers = [...headerBefore.values()].flat();
    expect(headers.map((h) => [h.label, h.count, h.total])).toEqual([
      ["Today", 2, 150_000],
      ["Yesterday", 1, -32_000],
    ]);
  });

  it("starts the days after today folded, and opens one when it is toggled", () => {
    const rows = rowsOf([tx({ date: utc(2026, 12, 25), amount: 5 }), tx({ amount: 7 }), tx({ date: utc(2026, 12, 16) })]);
    const { headerBefore, hiddenRows } = model.groupHeaders(rows, ["date"], new Set());
    const headers = [...headerBefore.values()].flat();
    expect(headers.map((h) => [h.label, h.open])).toEqual([
      ["Fri 25 Dec", false],
      ["Today", true],
      ["Yesterday", true],
    ]);
    expect([...hiddenRows]).toEqual([rows[0].id]);
    const opened = model.groupHeaders(rows, ["date"], new Set([headers[0].path]));
    expect(opened.hiddenRows.size).toBe(0);
    expect(model.groupHeaders(rows, ["date"], new Set([headers[1].path])).hiddenRows.has(rows[1].id)).toBe(true);
  });

  it("orders groups by person in the household's order, and hides the rows of a folded group", () => {
    const rows = rowsOf([tx({ person: "Istri" }), tx({ person: "Suami" }), tx({ person: "Istri" })]);
    const sorted = model.sortForGroups(rows, ["person"]);
    expect(sorted.map((r) => r.entry.person)).toEqual(["Suami", "Istri", "Istri"]);
    const { headerBefore, hiddenRows } = model.groupHeaders(sorted, ["person"], new Set(["Istri"]));
    const istri = headerBefore.get(sorted[1].id)![0];
    expect(istri).toMatchObject({ label: "Wife", count: 2, open: false });
    expect([...hiddenRows]).toEqual([sorted[1].id, sorted[2].id]);
  });

  it("orders account groups A to Z by name and currency", () => {
    const rows = rowsOf([tx({ accountAppId: "usd" }), tx({ accountAppId: "bca" }), tx({ accountAppId: "cash" })]);
    const labels = [...model.groupHeaders(model.sortForGroups(rows, ["account"]), ["account"], new Set()).headerBefore.values()].flat().map((h) => h.label);
    expect(labels).toEqual(["BCA · IDR", "Cash · IDR", "Wise · USD"]);
  });

  it("reads the Group by choice saved in the browser, old and new", () => {
    expect(readGroupBy("person")).toEqual(["person"]);
    expect(readGroupBy('["account","person"]')).toEqual(["account"]);
    expect(readGroupBy('["month"]')).toEqual([]);
    expect(readGroupBy("{broken")).toBeNull();
    expect(readGroupBy(null)).toBeNull();
  });
});
