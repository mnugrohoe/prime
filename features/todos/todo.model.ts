import "server-only";
import { defineModel } from "@/lib/db";
import { persons } from "@/lib/domain";
import { todoStatuses } from "./todo.rules";

// The `todo` tab (docs/04-DATABASE.md §3, R2.9): the household's shared to-do list. `completed_at` is set
// by the app when the status becomes DONE and cleared when it is reopened.

export const todoModel = defineModel("todo", {
  title: { type: "string", required: true },
  notes: { type: "string" },
  assignee: { type: "string", required: true, enum: persons },
  due_date: { type: "date" },
  status: { type: "string", required: true, enum: todoStatuses, default: "OPEN" },
  completed_at: { type: "date" },
} as const);
