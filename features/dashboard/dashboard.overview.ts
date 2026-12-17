// Pure: Home's summary of the whole household (owner 2026-12-17: "capture the entire app"), one line per part
// of Prime that is not money in accounts: debts, to-dos, vehicles, important dates and assets.

export interface OverviewInput {
  today: string; // yyyy-MM-dd
  debts: { type: "BORROWED" | "LENT"; remaining: number; settled: boolean }[];
  todos: { status: string; dueDate: string | null }[];
  /** This month's fuel spending, and the most urgent service (null when none is soon or late). */
  fuelThisMonth: number;
  service: { name: string; when: string; overdue: boolean } | null;
  dates: { title: string; next: string | null }[];
  assets: { status: string; value: number | null }[];
}

export interface Overview {
  debts: { owe: number; owed: number; open: number };
  todos: { open: number; overdue: number };
  vehicles: { fuel: number; service: OverviewInput["service"] };
  nextDate: { title: string; days: number } | null;
  assets: { count: number; value: number };
}

const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

export function overview(input: OverviewInput): Overview {
  const open = input.debts.filter((d) => !d.settled);
  const todos = input.todos.filter((t) => t.status !== "DONE");
  const upcoming = input.dates
    .filter((d): d is { title: string; next: string } => d.next !== null && d.next >= input.today)
    .sort((a, b) => a.next.localeCompare(b.next))[0];
  const owned = input.assets.filter((a) => a.status === "ACTIVE");
  return {
    debts: {
      owe: open.filter((d) => d.type === "BORROWED").reduce((sum, d) => sum + d.remaining, 0),
      owed: open.filter((d) => d.type === "LENT").reduce((sum, d) => sum + d.remaining, 0),
      open: open.length,
    },
    todos: { open: todos.length, overdue: todos.filter((t) => t.dueDate !== null && t.dueDate < input.today).length },
    vehicles: { fuel: input.fuelThisMonth, service: input.service },
    nextDate: upcoming ? { title: upcoming.title, days: dayNumber(upcoming.next) - dayNumber(input.today) } : null,
    assets: { count: owned.length, value: owned.reduce((sum, a) => sum + (a.value ?? 0), 0) },
  };
}

/** A change in the history, as Home's activity line reads it. */
export interface ActivityLine {
  id: string;
  at: string;
  who: string | null;
  op: "create" | "update" | "delete" | "replace";
  table: string;
  /** What the row is called (its description, name or title), when the change carried it. */
  name: string | null;
}

/** The tables Home's activity names, and the page each opens. Others (keywords, sync copies) stay out. */
export const activityPages: Record<string, string> = {
  transaction: "/transactions",
  account: "/accounts",
  budget: "/budget",
  recurring: "/recurring",
  debt: "/debts",
  todo: "/todo",
  asset: "/assets",
  fuel_log: "/fuel",
  maintenance_log: "/maintenance",
  maintenance_rule: "/maintenance",
  important_date: "/important-dates",
  category: "/categories",
  vendor: "/vendors",
};

/** The latest changes a member would want to know of, newest first, at most `limit`. */
export function activity(changes: { id: string; at: Date; who: string | null; op: ActivityLine["op"]; tab: string; fields: { field: string; from: string | null; to: string | null }[] }[], limit = 8): ActivityLine[] {
  const named = (fields: { field: string; from: string | null; to: string | null }[]) => {
    for (const key of ["description", "name", "title"]) {
      const field = fields.find((f) => f.field === key);
      if (field) return field.to ?? field.from;
    }
    return null;
  };
  return changes
    .filter((c) => c.tab in activityPages && c.op !== "replace")
    .slice(0, limit)
    .map((c) => ({ id: c.id, at: c.at.toISOString(), who: c.who, op: c.op, table: c.tab, name: named(c.fields) }));
}

/** An open to-do as Home's to-do card reads it. */
export interface TodoLine {
  appId: string;
  title: string;
  assignee: string;
  /** Days from today to the due date (negative when late), or null when it has none. */
  days: number | null;
  overdue: boolean;
}

/**
 * The open to-dos for Home's card, in place of the activity for everyone but Developers (owner 2026-12-17):
 * the late ones first, then the soonest due, those without a date last; at most `limit`.
 */
export function openTodos(todos: { appId: string; title: string; assignee: string; status: string; dueDate: string | null }[], today: string, limit = 6): { lines: TodoLine[]; open: number } {
  const open = todos
    .filter((t) => t.status !== "DONE")
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title));
  return {
    open: open.length,
    lines: open.slice(0, limit).map((t) => ({
      appId: t.appId,
      title: t.title,
      assignee: t.assignee,
      days: t.dueDate ? dayNumber(t.dueDate) - dayNumber(today) : null,
      overdue: t.dueDate !== null && t.dueDate < today,
    })),
  };
}
