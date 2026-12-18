import type { Person } from "@/lib/domain";

// The to-dos that belong in Needs attention (audit 014 R1, owner 2026-12-18): this member's own or Bersama's,
// still open, overdue or due within the horizon. A to-do with no date is not urgent. Pure.

export interface TodoDue {
  todoAppId: string;
  name: string;
  /** `yyyy-MM-dd`. */
  due: string;
  /** Days from today; negative once overdue. */
  days: number;
  overdue: boolean;
}

const DAY = 86_400_000;

export function todoDues(
  todos: { appId: string; title: string; assignee: Person; dueDate: string | null; status: "OPEN" | "DONE" }[],
  person: Person | null,
  today: string,
  horizon: number,
): TodoDue[] {
  const start = Date.parse(`${today}T00:00:00Z`);
  return todos
    .flatMap((todo) => {
      if (todo.status !== "OPEN" || todo.dueDate === null) return [];
      if (todo.assignee !== "Bersama" && todo.assignee !== person) return [];
      const days = Math.round((Date.parse(`${todo.dueDate}T00:00:00Z`) - start) / DAY);
      if (days > horizon) return [];
      return [{ todoAppId: todo.appId, name: todo.title, due: todo.dueDate, days, overdue: days < 0 }];
    })
    .sort((a, b) => a.days - b.days);
}
