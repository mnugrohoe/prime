"use server";

import { after } from "next/server";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { sheetsChanged } from "@/lib/sheets-cache";
import { requireSession } from "@/features/auth";
import { pushTodo } from "./todo-push";
import { todoModel } from "./todo.model";
import { todoInputSchema, type TodoValues } from "./todo.schema";

// Write side of the to-do list (R2.9, R2.10). Any member may add, change, tick off or delete any to-do
// (Q81). The assignee hears of a new to-do, a new assignee and a completion after the answer, never the
// member who made the change.

function later(work: () => Promise<void>) {
  try {
    after(work);
  } catch {
    // outside a request there is no one to tell
  }
}

export async function saveTodo(appId: string | null, input: TodoValues): Promise<ActionResult<{ appId: string }>> {
  const user = await requireSession();
  const parsed = todoInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const model = await todoModel();
    const row = { title: data.title, notes: data.notes, assignee: data.assignee, due_date: data.dueDate ? new Date(`${data.dueDate}T00:00:00Z`) : null };
    if (appId) {
      const current = await model.findById(appId);
      if (!current) return fail("NOT_FOUND", "To-do gone");
      await model.updateById(appId, row);
      sheetsChanged();
      if (current.assignee !== data.assignee) later(() => pushTodo("assigned", data.assignee, user.id));
      return ok({ appId });
    }
    const created = await model.create({ ...row, status: "OPEN", completed_at: null });
    sheetsChanged();
    later(() => pushTodo("assigned", data.assignee, user.id));
    return ok({ appId: created.id });
  } catch (error) {
    return storageFailed("todos.save", error);
  }
}

/** One tap: open becomes done (with its time), done is reopened. */
export async function toggleTodo(appId: string): Promise<ActionResult<{ status: "OPEN" | "DONE" }>> {
  const user = await requireSession();
  try {
    const model = await todoModel();
    const current = await model.findById(appId);
    if (!current) return fail("NOT_FOUND", "To-do gone");
    const done = current.status !== "DONE";
    await model.updateById(appId, { status: done ? "DONE" : "OPEN", completed_at: done ? new Date() : null });
    sheetsChanged();
    if (done) later(() => pushTodo("done", current.assignee, user.id));
    return ok({ status: done ? "DONE" : "OPEN" });
  } catch (error) {
    return storageFailed("todos.toggle", error);
  }
}

export async function deleteTodo(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    const model = await todoModel();
    if (!(await model.findById(appId))) return fail("NOT_FOUND", "To-do gone");
    await model.deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("todos.delete", error);
  }
}
