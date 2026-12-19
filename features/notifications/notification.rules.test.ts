import { describe, expect, it } from "vitest";
import type { AttentionItem } from "@/features/dashboard/client";
import { categoryCounts, inCategory, notificationGroups, overShare, visibleCategories } from "./notification.rules";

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
    expect(categoryCounts([bill, card], true)).toEqual({ all: 3, bills: 1, cards: 1, services: 0, dates: 0, todos: 0, budgets: 0, system: 1 });
  });
  it("shows All and the categories that hold something", () => {
    expect(visibleCategories(categoryCounts([bill], false))).toEqual(["all", "bills"]);
    expect(visibleCategories(categoryCounts([], true))).toEqual(["all", "system"]);
  });
});

describe("notification categories, to-dos and far dates", () => {
  const todo: AttentionItem = { kind: "todo", key: "t", name: "Pay tax", days: -11, overdue: true };
  it("counts a to-do as a to-do, not as a budget", () => {
    expect(categoryCounts([todo, budget], false)).toMatchObject({ todos: 1, budgets: 1, all: 2 });
    expect(inCategory([todo, budget], "budgets").map((i) => i.key)).toEqual(["f"]);
    expect(visibleCategories(categoryCounts([todo], false))).toEqual(["all", "todos"]);
  });
  it("puts a thing more than a week away under Later, not This week", () => {
    const service: AttentionItem = { ...card, kind: "card", key: "far", days: 25 };
    expect(notificationGroups([service, card]).map((s) => [s.group, s.items.map((i) => i.key)])).toEqual([
      ["week", ["c"]],
      ["later", ["far"]],
    ]);
  });
});

describe("notification sections", () => {
  it("puts overdue first, then today and this week, then budgets furthest over first", () => {
    const soon: AttentionItem = { ...card, key: "soon", days: 0 };
    const little: AttentionItem = { kind: "budget", key: "little", name: "Kids", spent: 103, budget: 100 };
    const far: AttentionItem = { kind: "budget", key: "far", name: "Admin", spent: 436, budget: 100 };
    const sections = notificationGroups([little, card, far, soon, bill]);
    expect(sections.map((s) => s.group)).toEqual(["overdue", "today", "week", "budgets"]);
    expect(sections.at(-1)!.items.map((i) => i.key)).toEqual(["far", "little"]);
    expect(notificationGroups([card]).map((s) => s.group)).toEqual(["week"]);
  });
  it("measures how far a budget is spent", () => {
    expect(overShare(150, 100)).toBe(1.5);
    expect(overShare(5, 0)).toBe(Infinity);
  });
});
