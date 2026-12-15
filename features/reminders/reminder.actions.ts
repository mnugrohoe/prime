"use server";

import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/features/auth";

// What a member does with a reminder (R2.4, docs/05-API.md): "done" is shared by the household, "read"
// is the member's own. The inbox of R2.7 calls these.

export async function markDone(reminderId: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  if (!z.uuid().safeParse(reminderId).success) return fail("NOT_FOUND", "Reminder gone");
  try {
    const db = prisma().reminders;
    const { count } = await db.updateMany({
      where: { id: reminderId, status: "PENDING" },
      data: { status: "DONE", done_by: user.id, done_at: new Date() },
    });
    // already settled by someone else is fine
    if (count === 0 && !(await db.findUnique({ where: { id: reminderId } }))) return fail("NOT_FOUND", "Reminder gone");
    return ok(null);
  } catch (error) {
    return storageFailed("reminders.done", error);
  }
}

export async function markRead(reminderId: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  if (!z.uuid().safeParse(reminderId).success) return fail("NOT_FOUND", "Reminder gone");
  try {
    await prisma().reminder_reads.createMany({ data: [{ reminder_id: reminderId, user_id: user.id }], skipDuplicates: true });
    return ok(null);
  } catch (error) {
    return storageFailed("reminders.read", error);
  }
}
