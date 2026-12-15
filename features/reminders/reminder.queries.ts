import "server-only";
import { prisma } from "@/lib/prisma";
import { toIsoDay } from "@/lib/dates";
import { keyOf, type SourceType, type Wanted } from "./reminder.rules";

// What the household's lists know about their reminders (R2.7): the lists themselves are worked out
// live, and each item is joined to its row for "done" and the member's own "read".

export interface ReminderState {
  id: string;
  /** Marked done: by a member, or by the job once paid. */
  done: boolean;
  /** A member marked it done, not the job. */
  byMember: boolean;
  read: boolean;
}

/** The rows of the given sources and due dates, by `keyOf`; an item without a row is not in it. */
export async function reminderStates(
  keys: Pick<Wanted, "sourceType" | "sourceId" | "dueDay">[],
  userId: string,
): Promise<Map<string, ReminderState>> {
  if (keys.length === 0) return new Map();
  const rows = await prisma().reminders.findMany({
    where: { OR: keys.map((k) => ({ source_type: k.sourceType, source_id: k.sourceId, due_date: new Date(k.dueDay) })) },
    include: { reminder_reads: { where: { user_id: userId }, select: { read_at: true } } },
  });
  return new Map(
    rows.map((row) => [
      keyOf({ sourceType: row.source_type as SourceType, sourceId: row.source_id, dueDay: toIsoDay(row.due_date) }),
      { id: row.id, done: row.status === "DONE", byMember: row.done_by !== null, read: row.reminder_reads.length > 0 },
    ]),
  );
}
