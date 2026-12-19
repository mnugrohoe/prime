import { describe, expect, it } from "vitest";
import { defaultAssignee, filterTodos, groupTodos, isMine, isOverdue, pushRecipients, sortTodos, type Todo } from "./todo.rules";

const todo = (over: Partial<Todo>): Todo => ({ appId: "a", title: "T", notes: null, assignee: "Suami", dueDate: null, status: "OPEN", completedAt: null, ...over });

describe("todo rules", () => {
  it("Mine is my person or Bersama", () => {
    expect(isMine(todo({ assignee: "Suami" }), "Suami")).toBe(true);
    expect(isMine(todo({ assignee: "Istri" }), "Suami")).toBe(false);
    expect(isMine(todo({ assignee: "Bersama" }), "Suami")).toBe(true);
    expect(isMine(todo({ assignee: "Suami" }), null)).toBe(false);
    expect(isMine(todo({ assignee: "Bersama" }), null)).toBe(true);
  });

  it("filters", () => {
    const list = [todo({ appId: "1", assignee: "Suami" }), todo({ appId: "2", assignee: "Istri", status: "DONE" }), todo({ appId: "3", assignee: "Bersama" })];
    expect(filterTodos(list, "all", "Suami")).toHaveLength(3);
    expect(filterTodos(list, "mine", "Suami").map((t) => t.appId)).toEqual(["1", "3"]);
    expect(filterTodos(list, "open", "Suami").map((t) => t.appId)).toEqual(["1", "3"]);
    expect(filterTodos(list, "done", "Suami").map((t) => t.appId)).toEqual(["2"]);
  });

  it("orders open by due date with undated last, then done by the latest", () => {
    const sorted = sortTodos([
      todo({ appId: "no-date", title: "B" }),
      todo({ appId: "late", dueDate: "2026-12-20" }),
      todo({ appId: "soon", dueDate: "2026-12-10" }),
      todo({ appId: "old", status: "DONE", completedAt: "2026-12-01T00:00:00Z" }),
      todo({ appId: "new", status: "DONE", completedAt: "2026-12-05T00:00:00Z" }),
    ]);
    expect(sorted.map((t) => t.appId)).toEqual(["soon", "late", "no-date", "new", "old"]);
  });

  it("is overdue only while open and past its day", () => {
    expect(isOverdue(todo({ dueDate: "2026-12-14" }), "2026-12-15")).toBe(true);
    expect(isOverdue(todo({ dueDate: "2026-12-15" }), "2026-12-15")).toBe(false);
    expect(isOverdue(todo({ dueDate: "2026-12-14", status: "DONE" }), "2026-12-15")).toBe(false);
    expect(isOverdue(todo({ dueDate: null }), "2026-12-15")).toBe(false);
  });

  it("tells the assignee's logins, never the one who changed it; Bersama is everyone", () => {
    const members = [
      { id: "u1", person: "Suami" },
      { id: "u2", person: "Istri" },
      { id: "u3", person: null },
    ];
    expect(pushRecipients("Istri", members, "u1")).toEqual(["u2"]);
    expect(pushRecipients("Istri", members, "u2")).toEqual([]);
    expect(pushRecipients("Bersama", members, "u1")).toEqual(["u2", "u3"]);
  });

  it("starts the quick-add on my person, Bersama without one", () => {
    expect(defaultAssignee("Istri")).toBe("Istri");
    expect(defaultAssignee(null)).toBe("Bersama");
  });

  it("cuts the list into urgency sections and leaves empty ones out", () => {
    const list = sortTodos([
      todo({ appId: "late", dueDate: "2026-12-10" }),
      todo({ appId: "now", dueDate: "2026-12-19" }),
      todo({ appId: "soon", dueDate: "2026-12-22" }),
      todo({ appId: "far", dueDate: "2027-02-01" }),
      todo({ appId: "open", dueDate: null }),
      todo({ appId: "ok", status: "DONE", dueDate: "2026-12-01", completedAt: "2026-12-02T00:00:00Z" }),
    ]);
    expect(groupTodos(list, "2026-12-19").map((g) => [g.key, g.todos.map((t) => t.appId)])).toEqual([
      ["overdue", ["late"]],
      ["today", ["now"]],
      ["week", ["soon"]],
      ["later", ["far"]],
      ["none", ["open"]],
      ["done", ["ok"]],
    ]);
    expect(groupTodos(list.filter((t) => t.status === "OPEN"), "2026-12-19").some((g) => g.key === "done")).toBe(false);
  });
});
