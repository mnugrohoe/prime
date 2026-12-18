import { describe, expect, it } from "vitest";
import { balancesSummary, billsSummary, budgetSummary, cutAnswer, KEPT, matchName, spendingSummary, todosSummary, top } from "./assistant.rules";

describe("assistant rules", () => {
  it("top cuts a list and counts the rest", () => {
    expect(top([1, 2, 3, 4, 5, 6, 7])).toEqual({ total: 7, rows: [1, 2, 3, 4, 5], more: 2 });
    expect(top([1], 5).more).toBe(0);
  });

  it("matchName: exact wins, two readings are many, nothing is none", () => {
    const items = [{ name: "BCA" }, { name: "BCA Savings" }, { name: "Cash" }, { name: "Cash Wallet" }];
    expect(matchName(items, " bca ")).toEqual({ kind: "one", item: { name: "BCA" } });
    expect(matchName(items, "wallet")).toEqual({ kind: "one", item: { name: "Cash Wallet" } });
    expect(matchName(items, "c")).toMatchObject({ kind: "many" });
    expect(matchName(items, "visa")).toEqual({ kind: "none" });
    expect(matchName(items, "  ")).toEqual({ kind: "none" });
  });

  it("balances: active only, largest first, total in IDR, compact", () => {
    const row = (name: string, balanceIdr: number | null, active = true) => ({ name, type: "BANK", currency: "IDR", balance: balanceIdr ?? 0, balanceIdr, active });
    const out = balancesSummary([row("A", 100), row("B", 5_000.4), row("Old", 9_999, false), row("C", -300), row("D", 1), row("E", 2), row("F", 3)]);
    expect(out.totalIdr).toBe(4_806);
    expect(out.accountCount).toBe(6);
    expect(out.accounts.map((a) => a.name)).toEqual(["B", "C", "A", "F", "E"]);
    expect(out.more).toBe(1);
  });

  it("spending: skips zero rows, largest first", () => {
    const out = spendingSummary([{ name: "Food", spent: 200, budget: null }, { name: "Fuel", spent: 0, budget: 50 }, { name: "Rent", spent: 900.6, budget: null }]);
    expect(out.totalIdr).toBe(1_101);
    expect(out.categories).toEqual([{ name: "Rent", spentIdr: 901 }, { name: "Food", spentIdr: 200 }]);
  });

  it("budget: left per category, over budget first, with the sums", () => {
    const out = budgetSummary([
      { name: "Food", spent: 300, budget: 250 },
      { name: "Fuel", spent: 10, budget: 100 },
      { name: "Rent", spent: 900, budget: null },
    ]);
    expect(out.categories.map((c) => [c.name, c.leftIdr])).toEqual([["Food", -50], ["Fuel", 90]]);
    expect(out).toMatchObject({ budgetIdr: 350, spentIdr: 310, leftIdr: 40, categoryCount: 2 });
  });

  it("bills and to-dos count overdue ones and cut the list", () => {
    const bills = Array.from({ length: 7 }, (_, i) => ({ name: `B${i}`, amount: 10, due: "2026-12-20", days: i - 1, overdue: i === 0 }));
    expect(billsSummary(bills)).toMatchObject({ billCount: 7, overdueCount: 1, totalIdr: 70, more: 2 });
    const todos = todosSummary([{ title: "a", assignee: "Suami", dueDate: "2026-12-01", overdue: true }, { title: "b", assignee: "Bersama", dueDate: null, overdue: false }]);
    expect(todos).toMatchObject({ openCount: 2, overdueCount: 1, more: 0 });
  });

  it("keeps more rows when the in-app chat asks, and cuts them again for a short door", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ name: `C${i}`, spent: 100 - i, budget: null }));
    const kept = spendingSummary(rows, KEPT);
    expect(kept.categories).toHaveLength(12);
    expect(kept.more).toBe(0);
    const cut = cutAnswer(kept);
    expect((cut.categories as unknown[]).length).toBe(5);
    expect(cut.more).toBe(7);
    expect(spendingSummary(rows).categories).toHaveLength(5);
    expect(cutAnswer({ totalIdr: 1, categories: [{ name: "a" }], more: 0 })).toEqual({ totalIdr: 1, categories: [{ name: "a" }], more: 0 });
  });
});
