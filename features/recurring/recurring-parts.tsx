"use client";

import { type ViewText } from "@/components/view-switch";
import { formatDate } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { type TransactionsText } from "@/features/transactions/client";
import { type BillRow } from "./recurring.board";
import { type RecurringType } from "./recurring.rules";

export interface RecurringText {
  views: ViewText;
  t: Messages["recurring"];
  common: Messages["common"];
  errors: Messages["errors"];
  entry: TransactionsText;
}

export interface BillItem extends BillRow {
  name: string;
  isVariable: boolean;
  categoryAppId: string;
  accountAppId: string;
  type: RecurringType;
  interval: number;
  schedule: string | null;
  startDate: string;
  endDate: string | null;
  remindSchedule: string | null;
  debtAppId: string | null;
  remarks: string | null;
  autoPay: boolean;
  active: boolean;
}

export const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));

/** Weekday 1 (Monday) to 7 in the reader's language. */
export const weekdayName = (n: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, n)));

/** "every month on day 5", from the bill's schedule. */
export function scheduleText(bill: Pick<BillItem, "type" | "interval" | "schedule">, t: Messages["recurring"], locale: string): string {
  const every = bill.interval > 1 ? t.everyN[bill.type].replace("{n}", String(bill.interval)) : t.every[bill.type];
  const s = bill.schedule;
  if (!s || bill.type === "DAILY") return every;
  if (bill.type === "WEEKLY") return `${every} ${t.onWeekday.replace("{weekday}", weekdayName(Number(s), locale))}`;
  if (bill.type === "MONTHLY") return `${every} ${t.onDay.replace("{day}", s)}`;
  const [month, dayOfMonth] = s.split("-").map(Number) as [number, number];
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, dayOfMonth)));
  return `${every} ${t.onDate.replace("{date}", date)}`;
}
