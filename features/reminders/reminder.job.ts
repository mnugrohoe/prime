import "server-only";
import { listImportantDates, nextOccurrence } from "@/features/important-dates";
import { listFuelLogs } from "@/features/fuel";
import { prisma } from "@/lib/prisma";
import { toIsoDay, todayIn } from "@/lib/dates";
import { signOf } from "@/lib/domain";
import { listAccounts } from "@/features/accounts";
import { listAssets } from "@/features/assets";
import { listCategories } from "@/features/categories";
import { listMaintenanceLogs, listMaintenanceRules, standings } from "@/features/maintenance";
import { listRecurring } from "@/features/recurring";
import { allTransactionRows } from "@/features/transactions";
import {
  billReminders,
  billStatus,
  cardReminders,
  cardStatus,
  planReminders,
  dateReminders,
  dateStatus,
  type Dated,
  serviceReminders,
  serviceStatus,
  type Service,
  type Payment,
  type Row,
  type SignedRow,
  type SourceType,
} from "./reminder.rules";

// The reminder rows step of the midnight job (R2.4). It runs after the sync and auto pay, so payments
// typed into the sheet, saved through the API or paid by themselves all mark their reminders done. Safe
// to run twice: rows are unique per source and due date, and a settled row stays settled.

/** The midnight job's day, as the other steps use it. */
const JOB_TIME_ZONE = "Asia/Jakarta";
const SOURCES: SourceType[] = ["RECURRING", "CARD_DUE", "MAINTENANCE", "IMPORTANT_DATE"];

export async function syncReminders(): Promise<{ created: number; updated: number }> {
  const [bills, accounts, categories, rows, rules, logs, assets, fills, importantDates] = await Promise.all([
    listRecurring(),
    listAccounts(),
    listCategories(),
    allTransactionRows(),
    listMaintenanceRules(),
    listMaintenanceLogs(),
    listAssets(),
    listFuelLogs(),
    listImportantDates(),
  ]);
  const today = todayIn(JOB_TIME_ZONE);
  const typeOf = new Map(categories.map((c) => [c.appId, c.type]));
  const payments = new Map<string, Payment[]>();
  const byAccount = new Map<string, SignedRow[]>();
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };
  for (const row of rows) {
    if (row.recurring_app_id) push(payments, row.recurring_app_id, { date: row.date, amount: row.amount });
    if (!row.account_app_id) continue;
    // an unknown category counts as spending, as the balances do
    const type = row.category_app_id ? typeOf.get(row.category_app_id) : undefined;
    push(byAccount, row.account_app_id, { date: row.date, amount: (type ? signOf(type) : -1) * row.amount });
  }
  const billById = new Map(bills.map((b) => [b.appId, b]));
  const cardById = new Map(accounts.map((a) => [a.appId, a]));
  const assetById = new Map(assets.filter((a) => a.status === "ACTIVE").map((a) => [a.appId, a]));
  const services: Service[] = standings(rules, logs, today, fills).map(({ rule, next }) => {
    const asset = assetById.get(rule.assetAppId);
    return { appId: rule.appId, name: `${asset?.name ?? "?"}: ${rule.name}`, due: next.date ? toIsoDay(next.date) : null, active: rule.active && !!asset };
  });
  const serviceById = new Map(services.map((s) => [s.appId, s]));
  const dates: Dated[] = importantDates.map((d) => {
    const next = nextOccurrence(d, today);
    return { appId: d.appId, title: d.title, next: next ? toIsoDay(next) : null, remindSchedule: d.remindSchedule, active: d.active };
  });
  const dateById = new Map(dates.map((d) => [d.appId, d]));
  const wanted = [
    ...dates.flatMap((date) => dateReminders(date, today)),
    ...services.flatMap((service) => serviceReminders(service, today)),
    ...bills.flatMap((bill) => billReminders(bill, payments.get(bill.appId) ?? [], today)),
    ...accounts.flatMap((card) => cardReminders(card, byAccount.get(card.appId) ?? [], today)),
  ];

  const db = prisma().reminders;
  const found = await db.findMany({
    where: {
      source_type: { in: SOURCES },
      OR: [{ status: "PENDING" }, { due_date: { in: wanted.map((w) => new Date(w.dueDay)) } }],
    },
  });
  const existing: Row[] = found.map((r) => ({
    id: r.id,
    sourceType: r.source_type as SourceType,
    sourceId: r.source_id,
    dueDay: toIsoDay(r.due_date),
    title: r.title,
    status: r.status as Row["status"],
    doneBy: r.done_by,
  }));
  const plan = planReminders(existing, wanted, (row) => {
    const due = new Date(row.dueDay);
    if (row.sourceType === "IMPORTANT_DATE") return dateStatus(dateById.get(row.sourceId), row.dueDay, today);
    if (row.sourceType === "MAINTENANCE") return serviceStatus(serviceById.get(row.sourceId), row.dueDay);
    return row.sourceType === "RECURRING"
      ? billStatus(billById.get(row.sourceId), payments.get(row.sourceId) ?? [], due, today)
      : cardStatus(cardById.get(row.sourceId), byAccount.get(row.sourceId) ?? [], due, today);
  });

  const { count } = await db.createMany({
    data: plan.create.map((w) => ({ source_type: w.sourceType, source_id: w.sourceId, due_date: new Date(w.dueDay), title: w.title })),
    skipDuplicates: true,
  });
  for (const change of plan.update) {
    // not over a member's "done" given while the job ran
    await db.updateMany({
      where: { id: change.id, done_by: null },
      data: { status: change.status, title: change.title, done_at: change.status === "DONE" ? new Date() : null },
    });
  }
  return { created: count, updated: plan.update.length };
}
