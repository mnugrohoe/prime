import "server-only";
import { prisma } from "@/lib/prisma";
import { toIsoDay } from "@/lib/dates";
import { listImportantDates } from "@/features/important-dates";
import { keyOf, type ReminderStatus, type SourceType, type Wanted } from "./reminder.rules";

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

export interface Reminder {
  appId: string;
  sourceType: SourceType;
  /** The appId of the bill, card, service rule or important date it is for. */
  sourceId: string;
  title: string;
  dueDate: string;
  status: ReminderStatus;
  /** This member has read it. */
  read: boolean;
}

const reminderInclude = (userId: string) => ({ reminder_reads: { where: { user_id: userId }, select: { read_at: true } } });

/** An important date's reminder is only for the members the date names, as in the lunch digest. */
async function visibleTo(userId: string) {
  const mine = (await listImportantDates()).filter((d) => d.userIds.includes(userId)).map((d) => d.appId);
  return { OR: [{ source_type: { not: "IMPORTANT_DATE" } }, { source_id: { in: mine } }] };
}

function toReminder(row: { id: string; source_type: string; source_id: string; title: string; due_date: Date; status: string; reminder_reads: unknown[] }): Reminder {
  return {
    appId: row.id,
    sourceType: row.source_type as SourceType,
    sourceId: row.source_id,
    title: row.title,
    dueDate: toIsoDay(row.due_date),
    status: row.status as ReminderStatus,
    read: row.reminder_reads.length > 0,
  };
}

/** The reminders a member sees, latest due date first, a page at a time; `cursor` is the last row's id. */
export async function listReminders(
  userId: string,
  filter: { status?: ReminderStatus; from?: Date; to?: Date },
  cursor: string | null,
  limit: number,
): Promise<{ items: Reminder[]; cursor: string | null }> {
  const rows = await prisma().reminders.findMany({
    where: { ...(await visibleTo(userId)), status: filter.status, due_date: { gte: filter.from, lte: filter.to } },
    include: reminderInclude(userId),
    orderBy: [{ due_date: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, limit).map(toReminder);
  return { items, cursor: rows.length > limit ? items.at(-1)!.appId : null };
}

export async function findReminder(userId: string, id: string): Promise<Reminder | null> {
  const row = await prisma().reminders.findFirst({ where: { id, ...(await visibleTo(userId)) }, include: reminderInclude(userId) });
  return row ? toReminder(row) : null;
}
