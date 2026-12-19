import { persons, type Person } from "@/lib/domain";
import { urgencyOf, type Urgency } from "@/lib/urgency";

// The shared to-do list (R2.9, Q81, Q82): who a to-do is for, how the list is filtered and ordered, and who
// hears about a change. Pure.

export const todoStatuses = ["OPEN", "DONE"] as const;
export type TodoStatus = (typeof todoStatuses)[number];
export const todoFilters = ["all", "mine", "open", "done"] as const;
export type TodoFilter = (typeof todoFilters)[number];
export { persons };

export interface Todo {
  appId: string;
  title: string;
  notes: string | null;
  assignee: Person;
  /** `yyyy-MM-dd`. */
  dueDate: string | null;
  status: TodoStatus;
  /** ISO time, set when it became done. */
  completedAt: string | null;
}

/** "Mine" is for my person, or for Bersama (together). A login without a person (an Admin) sees only Bersama. */
export function isMine(todo: Pick<Todo, "assignee">, person: Person | null): boolean {
  return todo.assignee === "Bersama" || (person !== null && todo.assignee === person);
}

export function filterTodos(todos: Todo[], filter: TodoFilter, person: Person | null): Todo[] {
  if (filter === "mine") return todos.filter((t) => isMine(t, person));
  if (filter === "open") return todos.filter((t) => t.status === "OPEN");
  if (filter === "done") return todos.filter((t) => t.status === "DONE");
  return todos;
}

/** Open ones first, the soonest due on top and those without a date last; then the done ones, latest first. */
export function sortTodos(todos: Todo[]): Todo[] {
  const open = todos.filter((t) => t.status === "OPEN").sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title));
  const done = todos.filter((t) => t.status === "DONE").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.title.localeCompare(b.title));
  return [...open, ...done];
}

export function isOverdue(todo: Pick<Todo, "status" | "dueDate">, today: string): boolean {
  return todo.status === "OPEN" && todo.dueDate !== null && todo.dueDate < today;
}

/** Whose logins hear of a change: the assignee's (Bersama is everyone), never the one who made it. */
export function pushRecipients(assignee: Person, members: { id: string; person: string | null }[], actorId: string): string[] {
  return members.filter((m) => m.id !== actorId && (assignee === "Bersama" || m.person === assignee)).map((m) => m.id);
}

/** The assignee a quick-add starts on: my person, Bersama for a login without one. */
export function defaultAssignee(person: Person | null): Person {
  return person && persons.includes(person) ? person : "Bersama";
}

export type TodoGroupKey = Urgency | "none" | "done";

/** The sorted list cut into sections in the plan pages' one urgency language; empty sections are left out. */
export function groupTodos(sorted: Todo[], today: string): { key: TodoGroupKey; todos: Todo[] }[] {
  const keyOf = (t: Todo): TodoGroupKey => (t.status === "DONE" ? "done" : (urgencyOf(t.dueDate, today) ?? "none"));
  const order: TodoGroupKey[] = ["overdue", "today", "week", "later", "none", "done"];
  return order.map((key) => ({ key, todos: sorted.filter((t) => keyOf(t) === key) })).filter((g) => g.todos.length > 0);
}
