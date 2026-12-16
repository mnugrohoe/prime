import { describe, expect, it } from "vitest";
import type { AttentionItem } from "@/features/dashboard/client";
import { categoryCounts, inCategory, visibleCategories } from "./notification.rules";

const bill: AttentionItem = { kind: "bill", key: "b", billAppId: "b", name: "PDAM", amount: 1, currency: "IDR", days: -1, overdue: true, missed: 1 };
const card: AttentionItem = { kind: "card", key: "c", name: "Visa", amount: 1, days: 2 };
const budget: AttentionItem = { kind: "budget", key: "f", name: "Food", spent: 2, budget: 1 };

describe("notification categories", () => {
  it("files each item under its category, keeping the order", () => {
    const items = [bill, card, budget, { ...bill, key: "b2" }];
    expect(inCategory(items, "all")).toEqual(items);
    expect(inCategory(items, "bills").map((i) => i.key)).toEqual(["b", "b2"]);
    expect(inCategory(items, "system")).toEqual([]);
  });
  it("counts them, the Admin's notice as System", () => {
    expect(categoryCounts([bill, card], true)).toEqual({ all: 3, bills: 1, cards: 1, services: 0, dates: 0, budgets: 0, system: 1 });
  });
  it("shows All and the categories that hold something", () => {
    expect(visibleCategories(categoryCounts([bill], false))).toEqual(["all", "bills"]);
    expect(visibleCategories(categoryCounts([], true))).toEqual(["all", "system"]);
  });
});
