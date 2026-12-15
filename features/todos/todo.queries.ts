import "server-only";
import { cache } from "react";
import { toIsoDay } from "@/lib/dates";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import { todoModel } from "./todo.model";
import type { Todo } from "./todo.rules";

// an arrow: the cached function below is only defined once the module has run
export const listTodos = cache(() => readTodos());

async function readTodos(): Promise<Todo[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("todos.list", async () => {
    const rows = await (await todoModel()).findMany();
    return rows.map((row) => ({
      appId: row.id,
      title: row.title,
      notes: row.notes ?? null,
      assignee: row.assignee,
      dueDate: row.due_date ? toIsoDay(row.due_date) : null,
      status: row.status,
      completedAt: row.completed_at ? row.completed_at.toISOString() : null,
    }));
  });
}
