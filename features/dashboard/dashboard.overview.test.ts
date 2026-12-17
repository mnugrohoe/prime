import { describe, expect, it } from "vitest";
import { activity, openTodos, overview } from "./dashboard.overview";

const base = { today: "2026-12-17", debts: [], todos: [], fuelThisMonth: 0, service: null, dates: [], assets: [] };

describe("overview", () => {
  it("sums what is still open, and leaves settled debts and done to-dos out", () => {
    const o = overview({
      ...base,
      debts: [
        { type: "BORROWED", remaining: 100, settled: false },
        { type: "LENT", remaining: 40, settled: false },
        { type: "BORROWED", remaining: 0, settled: true },
      ],
      todos: [
        { status: "OPEN", dueDate: "2026-12-10" },
        { status: "OPEN", dueDate: null },
        { status: "DONE", dueDate: "2026-12-01" },
      ],
    });
    expect(o.debts).toEqual({ owe: 100, owed: 40, open: 2 });
    expect(o.todos).toEqual({ open: 2, overdue: 1 });
  });

  it("names the nearest date ahead, and counts only assets still owned", () => {
    const o = overview({
      ...base,
      dates: [
        { title: "Past", next: "2026-12-01" },
        { title: "Later", next: "2027-01-05" },
        { title: "Soon", next: "2026-12-20" },
        { title: "Gone", next: null },
      ],
      assets: [
        { status: "ACTIVE", value: 10 },
        { status: "ACTIVE", value: null },
        { status: "SOLD", value: 99 },
      ],
    });
    expect(o.nextDate).toEqual({ title: "Soon", days: 3 });
    expect(o.assets).toEqual({ count: 2, value: 10 });
  });
});

describe("activity", () => {
  it("keeps the household's tables, names the row, and skips sync copies", () => {
    const at = new Date("2026-12-17T01:00:00Z");
    const lines = activity([
      { id: "3", at, who: "Istri", op: "create", tab: "transaction", fields: [{ field: "description", from: null, to: "Kopi" }] },
      { id: "2", at, who: null, op: "replace", tab: "transaction", fields: [] },
      { id: "1", at, who: "Suami", op: "update", tab: "category_keyword", fields: [] },
      { id: "0", at, who: "Suami", op: "delete", tab: "todo", fields: [{ field: "title", from: "Galon", to: null }] },
    ]);
    expect(lines.map((l) => [l.id, l.name])).toEqual([
      ["3", "Kopi"],
      ["0", "Galon"],
    ]);
  });
});

describe("openTodos", () => {
  it("lists the late ones first, then the soonest due, those without a date last, and leaves done ones out", () => {
    const todo = (appId: string, dueDate: string | null, status = "OPEN") => ({ appId, title: appId, assignee: "Bersama", status, dueDate });
    const { lines, open } = openTodos([todo("later", "2026-12-25"), todo("none", null), todo("late", "2026-12-15"), todo("done", "2026-12-01", "DONE"), todo("today", "2026-12-17")], "2026-12-17", 3);
    expect(open).toBe(4);
    expect(lines.map((l) => [l.appId, l.days, l.overdue])).toEqual([
      ["late", -2, true],
      ["today", 0, false],
      ["later", 8, false],
    ]);
  });
});
