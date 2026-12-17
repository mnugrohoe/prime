import "server-only";
import { prisma } from "@/lib/prisma";
import { recordLog } from "@/lib/app-log";
import type { Person } from "@/lib/domain";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { sendPush } from "@/lib/push";
import { pushRecipients } from "./todo.rules";
import { withoutAdminLock } from "@/lib/notice-filter";

// The to-do push (R2.10, Q82): when a to-do is assigned or completed, the assignee's logins with push and
// the to-do notice on get one generic line, never the title. Runs after the response; a failure is only logged.

export async function pushTodo(change: "assigned" | "done", assignee: Person, actorId: string): Promise<void> {
  try {
    const members = await prisma().users.findMany({
      where: { id: { not: actorId }, ...withoutAdminLock, receive_push: true, todo_push: true },
      select: { id: true, person: true },
    });
    await sendPush(
      pushRecipients(assignee, members, actorId),
      async (locale) => {
        const { pushText } = await messagesFor(locale);
        return { title: "Prime", body: change === "assigned" ? pushText.todoAssigned : pushText.todoDone, url: localizePath(hasLocale(locale) ? locale : defaultLocale, "/todo") };
      },
      "TODO",
    );
  } catch (error) {
    await recordLog("push.todo", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
}
