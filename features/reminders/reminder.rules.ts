import { toIsoDay } from "@/lib/dates";
import { roundMoney } from "@/lib/money";
import { nextDueDate, statementBefore } from "@/features/accounts/account.rules";
import { billState, counts, periodAt, periodIndexOf, type Schedule } from "@/features/recurring/recurring.rules";

// Which reminder rows should exist and in what status (R2.4, docs/04-DATABASE.md §4). Pure: the midnight
// job passes the bills, cards, their rows and today. One row per source and due date; the schedule says
// from which day it exists (and, with the digest of R2.6, on which days it is sent).

/** Without a schedule: 3 days before, 1 day before and on the due day (Q111). */
export const DEFAULT_OFFSETS = [3, 1, 0];
const MAX_OFFSET = 365;
const DAY = 86_400_000;

/**
 * Days before the due date to remind on, earliest first (Q86): `7,3,1`, or `every:2x3`, every 2 days
 * 3 times ending on the due day (4, 2, 0; owner 2026-12-15). Anything else gives the default.
 */
export function reminderOffsets(text: string | null): number[] {
  const value = text?.trim() ?? "";
  const every = value.match(/^every:(\d{1,3})x(\d{1,2})$/);
  let days: number[] = [];
  if (every) days = Array.from({ length: Number(every[2]) }, (_, i) => i * Number(every[1]));
  else if (/^\d{1,3}(\s*,\s*\d{1,3})*$/.test(value)) days = value.split(",").map(Number);
  days = [...new Set(days.filter((d) => d <= MAX_OFFSET))].sort((a, b) => b - a);
  return days.length ? days : DEFAULT_OFFSETS;
}

export type SourceType = "RECURRING" | "CARD_DUE" | "MAINTENANCE" | "IMPORTANT_DATE";
export type ReminderStatus = "PENDING" | "DONE" | "SKIPPED";

export interface Wanted {
  sourceType: SourceType;
  sourceId: string;
  dueDay: string;
  title: string;
}

export interface Bill extends Schedule {
  appId: string;
  name: string;
  remindSchedule: string | null;
  autoPay: boolean;
  active: boolean;
}

export interface Payment {
  date: Date;
  amount: number;
}

/** The rows a bill asks for today: its latest overdue period, and the next one once it is near enough. */
export function billReminders(bill: Bill, payments: Payment[], today: Date): Wanted[] {
  if (!bill.active || bill.autoPay) return [];
  const state = billState(bill, payments, today);
  const lead = reminderOffsets(bill.remindSchedule)[0]!;
  const due: Date[] = [];
  const overdue = state.overdue.at(-1);
  if (overdue) due.push(overdue.due);
  if (state.next && state.next.due.getTime() - today.getTime() <= lead * DAY) due.push(state.next.due);
  return due.map((day) => ({ sourceType: "RECURRING", sourceId: bill.appId, dueDay: toIsoDay(day), title: bill.name }));
}

/**
 * Where a bill's row stands. A deleted bill, a changed schedule or a later payment leaves it skipped (Q54),
 * and so does a later unpaid period already overdue: an unpaid bill is one reminder, for its latest month
 * (owner 2026-12-15).
 */
export function billStatus(bill: Bill | undefined, payments: Payment[], dueDate: Date, today: Date): ReminderStatus {
  if (!bill) return "SKIPPED";
  const index = periodIndexOf(bill, dueDate);
  const period = periodAt(bill, index);
  if (period.due.getTime() !== dueDate.getTime() || !counts(bill, period)) return "SKIPPED";
  const paid = payments.map((p) => periodIndexOf(bill, p.date));
  if (paid.includes(index)) return "DONE";
  if (bill.autoPay || paid.some((i) => i > index)) return "SKIPPED";
  const latest = billState(bill, payments, today).overdue.at(-1);
  return latest && latest.due > dueDate ? "SKIPPED" : "PENDING";
}

export interface Card {
  appId: string;
  name: string;
  type: string;
  active: boolean;
  dueDay: number | null;
  statementDay: number | null;
}

/** A card's row as it moves the balance: spending below zero, money paid in above. */
export interface SignedRow {
  date: Date;
  amount: number;
}

/**
 * Whether the payment due on `dueDate` is made (owner 2026-12-15): the money paid into the card since its
 * statement day covers what was owed on that day. A card without a statement day: it owes nothing.
 */
export function cardPaid(statementDay: number | null, rows: SignedRow[], dueDate: Date, today: Date): boolean {
  const until = rows.filter((r) => r.date <= today);
  const sum = (list: SignedRow[]) => roundMoney(list.reduce((s, r) => s + r.amount, 0));
  if (statementDay === null) return sum(until) >= 0;
  const statement = statementBefore(statementDay, dueDate);
  // a statement still to come: what is owed now
  const cut = statement < today ? statement : today;
  const owed = -sum(until.filter((r) => r.date <= cut));
  return owed <= 0 || sum(until.filter((r) => r.date > cut && r.amount > 0)) >= owed;
}

const isCard = (card: Card | undefined): card is Card & { dueDay: number } =>
  !!card && card.active && card.type === "CREDIT_CARD" && card.dueDay !== null;

/** The row a card asks for today: its next payment day, once near enough and not paid yet. */
export function cardReminders(card: Card, rows: SignedRow[], today: Date): Wanted[] {
  if (!isCard(card)) return [];
  const due = nextDueDate(card.dueDay, today);
  if (due.getTime() - today.getTime() > DEFAULT_OFFSETS[0]! * DAY || cardPaid(card.statementDay, rows, due, today)) return [];
  return [{ sourceType: "CARD_DUE", sourceId: card.appId, dueDay: toIsoDay(due), title: card.name }];
}

export function cardStatus(card: Card | undefined, rows: SignedRow[], dueDate: Date, today: Date): ReminderStatus {
  // an archived card, or one whose payment day moved
  if (!isCard(card) || nextDueDate(card.dueDay, dueDate).getTime() !== dueDate.getTime()) return "SKIPPED";
  return cardPaid(card.statementDay, rows, dueDate, today) ? "DONE" : "PENDING";
}

/** A service rule as the reminders see it: its next date. */
export interface Service {
  appId: string;
  name: string;
  due: string | null;
  active: boolean;
}

/** The row a service rule asks for today: its next date, once near enough or past. */
export function serviceReminders(service: Service, today: Date): Wanted[] {
  if (!service.active || !service.due) return [];
  if (new Date(service.due).getTime() - today.getTime() > DEFAULT_OFFSETS[0]! * DAY) return [];
  return [{ sourceType: "MAINTENANCE", sourceId: service.appId, dueDay: service.due, title: service.name }];
}

/** Done once a service logged after the reminder began has moved the rule on; skipped when the rule stops counting. */
export function serviceStatus(service: Service | undefined, dueDay: string): ReminderStatus {
  if (!service || !service.active) return "SKIPPED";
  if (service.due === dueDay) return "PENDING";
  return service.due !== null && service.due > dueDay ? "DONE" : "SKIPPED";
}

/** An important date as the reminders see it: the next time it falls. */
export interface Dated {
  appId: string;
  title: string;
  next: string | null;
  remindSchedule: string | null;
  active: boolean;
}

/** The row an important date asks for today, from the first day of its schedule. */
export function dateReminders(date: Dated, today: Date): Wanted[] {
  if (!date.active || !date.next) return [];
  if (new Date(date.next).getTime() - today.getTime() > reminderOffsets(date.remindSchedule)[0]! * DAY) return [];
  return [{ sourceType: "IMPORTANT_DATE", sourceId: date.appId, dueDay: date.next, title: date.title }];
}

/** Done once its day has passed; skipped when it is deleted, switched off or moved. */
export function dateStatus(date: Dated | undefined, dueDay: string, today: Date): ReminderStatus {
  if (!date || !date.active) return "SKIPPED";
  if (date.next === dueDay) return "PENDING";
  return new Date(dueDay) < today ? "DONE" : "SKIPPED";
}

export interface Row extends Wanted {
  id: string;
  status: ReminderStatus;
  /** The member who marked it done; null when the job settled it, or nobody has. */
  doneBy: string | null;
}

export interface Plan {
  create: Wanted[];
  update: { id: string; status: ReminderStatus; title: string }[];
}

export const keyOf = (r: Pick<Wanted, "sourceType" | "sourceId" | "dueDay">) => `${r.sourceType} ${r.sourceId} ${r.dueDay}`;

/**
 * What the job writes. A row a member marked done is left alone. A row the job settled comes back only
 * when it is wanted again (a payment deleted, auto pay switched off). Nothing changes on a second run.
 */
export function planReminders(rows: Row[], wanted: Wanted[], statusOf: (row: Row) => ReminderStatus): Plan {
  const byKey = new Map(wanted.map((w) => [keyOf(w), w]));
  const update: Plan["update"] = [];
  for (const row of rows) {
    if (row.doneBy !== null) continue;
    const want = byKey.get(keyOf(row));
    if (row.status !== "PENDING" && !want) continue;
    const status = statusOf(row);
    const title = want?.title ?? row.title;
    if (status !== row.status || title !== row.title) update.push({ id: row.id, status, title });
  }
  const have = new Set(rows.map(keyOf));
  return { create: wanted.filter((w) => !have.has(keyOf(w))), update };
}

/** The open reminders of the lunch digest, by how close they are: `yyyy-MM-dd` days against today's. */
export function digestCounts(dueDays: string[], today: string): { overdue: number; today: number; soon: number } {
  return {
    overdue: dueDays.filter((day) => day < today).length,
    today: dueDays.filter((day) => day === today).length,
    soon: dueDays.filter((day) => day > today).length,
  };
}

/** Within the last 20 hours: the lunch job runs once a day, give or take an hour, and may be retried. */
export const DIGEST_WINDOW_MS = 20 * 60 * 60 * 1000;
