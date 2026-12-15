import type { Metadata } from "next";
import { toIsoDay, todayIn } from "@/lib/dates";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireSession } from "@/features/auth";
import { listTodos } from "./todo.queries";
import { TodosBoard } from "./todos-board";

// To-do (R2.9, docs/02-DESIGN.md §3.12b): the household's shared list. "Mine" is the login's person or Bersama.

export async function generateMetadata(): Promise<Metadata> {
  const { todo } = await getMessages();
  return { title: todo.title };
}

export async function TodosScreen() {
  const user = await requireSession();
  const [messages, todos] = await Promise.all([getMessages(), listTodos()]);
  return (
    <TodosBoard
      todos={todos}
      person={user.person}
      today={toIsoDay(todayIn(user.timezone))}
      text={{ t: messages.todo, people: messages.people, common: messages.common, errors: messages.errors }}
    />
  );
}
