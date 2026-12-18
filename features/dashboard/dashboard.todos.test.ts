import { describe, expect, it } from "vitest";
import { todoDues } from "./dashboard.todos";

const todo = (over: Partial<Parameters<typeof todoDues>[0][number]>) => ({ appId: "t", title: "Pay tax", assignee: "Bersama" as const, dueDate: "2026-12-20", status: "OPEN" as const, ...over });

describe("todoDues", () => {
  it("keeps open to-dos that are overdue or due within the horizon, soonest first", () => {
    const due = todoDues([todo({ appId: "a", dueDate: "2026-12-24" }), todo({ appId: "b", dueDate: "2026-12-16" }), todo({ appId: "c", dueDate: "2026-12-30" })], null, "2026-12-18", 7);
    expect(due.map((d) => d.todoAppId)).toEqual(["b", "a"]);
    expect(due[0]).toMatchObject({ days: -2, overdue: true });
    expect(due[1]).toMatchObject({ days: 6, overdue: false });
  });
  it("leaves out done, undated and other people's to-dos", () => {
    const due = todoDues([todo({ status: "DONE" }), todo({ dueDate: null }), todo({ assignee: "Istri" }), todo({ appId: "mine", assignee: "Suami" })], "Suami", "2026-12-18", 7);
    expect(due.map((d) => d.todoAppId)).toEqual(["mine"]);
  });
});
