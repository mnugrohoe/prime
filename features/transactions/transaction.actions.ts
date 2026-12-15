"use server";

import { after } from "next/server";
import { updateEach } from "@/lib/data-store";
import { sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { newAppId } from "@/lib/id";
import { isTransfer, type TransactionType } from "@/lib/domain";
import { historyChanged, listAccounts } from "@/features/accounts";
import { listAnalyticsAccounts } from "@/features/analytics-accounts";
import { requireSession } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { pushInstant } from "./instant-push";
import { transactionModel } from "./transaction.model";
import { toSheetWrites } from "./transaction.sheet";
import { findGroupRows, findRowsOfGroups, findTransactionRow, findTransactionRows, listTransactions, summarizeTransactions, type TransactionPage } from "./transaction.queries";
import {
  groupShape,
  isLinkedToLog,
  officeAnalyticsId,
  splitLines,
  toWrite,
  transferBalance,
  transferLegs,
  transferRoleOf,
  type FlowSummary,
  type TransactionRead,
  type TransferRole,
  type TransactionWrite,
} from "./transaction.rules";
import {
  splitInputSchema,
  transactionFilterSchema,
  transactionInputSchema,
  transferInputSchema,
  type SplitValues,
  type TransactionFilter,
  type TransactionValues,
  type TransferValues,
} from "./transaction.schema";

// Write side of transactions (R1.6, R1.7, docs/05-API.md §2). Any member may add, edit or delete any
// transaction (10: 3.2 #12). Rows go to the year spreadsheet of their date; gsheet-orm only writes the
// cells it owns, so formula columns stay untouched (10: 3.2 #16), and each create is its own append,
// so two members saving at once both land (10: 3.2 #17).
// Rows changed or deleted together go in one call per year spreadsheet (`{ id: { in } }`), never one
// call per row: Sheets allows about 60 reads a minute, and a long loop ran past the function's time limit.
// Every link is checked before a write: the category and account exist and are active (an edit may
// keep an inactive one the row already had), and the analytics account exists.

/** Ids of the rows written. */
export interface Saved {
  appIds: string[];
}

function changed() {
  sheetsChanged();
  // the accounts charts' older days follow the edit once the response is sent
  historyChanged();
}

/** Field name of each link, for the error next to the right field. */
type LinkField = "categoryAppId" | "accountAppId" | "analyticsAccountAppId";

const linkFailed = (field: LinkField, reason: string) =>
  fail("VALIDATION", `Bad ${field}`, { fields: { [field]: [reason] } });

/**
 * Null when every row's links are usable. `before` is the row (or the rows of the group) being
 * edited: their own categories and accounts stay allowed even when they were deactivated since.
 * `kind` says which category types fit: a single row never takes a transfer category, and a
 * transfer leg keeps the type it had.
 */
async function linksProblem(
  rows: TransactionWrite[],
  kind: "single" | { transfer: TransferRole[] } | { keepType: TransactionType },
  beforeRows?: TransactionRead | TransactionRead[],
): Promise<ActionResult<never> | null> {
  const earlier = beforeRows === undefined ? [] : Array.isArray(beforeRows) ? beforeRows : [beforeRows];
  const before = {
    category_app_id: new Set(earlier.map((row) => row.category_app_id)),
    account_app_id: new Set(earlier.map((row) => row.account_app_id)),
  };
  const [categories, accounts, analytics] = await Promise.all([
    listCategories(),
    listAccounts(),
    rows.some((row) => row.analytics_account_app_id) ? listAnalyticsAccounts() : Promise.resolve([]),
  ]);
  for (const [index, row] of rows.entries()) {
    const category = categories.find((c) => c.appId === row.category_app_id);
    if (!category || (!category.active && !before.category_app_id.has(category.appId)))
      return linkFailed("categoryAppId", "missing");
    // a group holds its children: an entry picks one of them (docs/19-CATEGORIES.md)
    if (!before.category_app_id.has(category.appId) && categories.some((c) => c.parentAppId === category.appId))
      return linkFailed("categoryAppId", "group");
    if (kind === "single" && isTransfer(category.type)) return linkFailed("categoryAppId", "transfer");
    if (typeof kind === "object" && "transfer" in kind && transferRoleOf(category.type) !== kind.transfer[index])
      return linkFailed("categoryAppId", kind.transfer[index] === "fee" ? "transfer" : "notTransfer");
    if (typeof kind === "object" && "keepType" in kind && isTransfer(kind.keepType) && category.type !== kind.keepType)
      return linkFailed("categoryAppId", "keepType");
    if (typeof kind === "object" && "keepType" in kind && !isTransfer(kind.keepType) && isTransfer(category.type))
      return linkFailed("categoryAppId", "transfer");
    const account = accounts.find((a) => a.appId === row.account_app_id);
    if (!account || (!account.active && !before.account_app_id.has(account.appId)))
      return linkFailed("accountAppId", "missing");
    if (row.analytics_account_app_id && !analytics.some((a) => a.appId === row.analytics_account_app_id))
      return linkFailed("analyticsAccountAppId", "missing");
  }
  // one currency: what leaves equals what arrives; two currencies go one to one (docs/02-DESIGN.md §3.7)
  if (typeof kind === "object" && "transfer" in kind) {
    const currencyOf = (id: string) => accounts.find((a) => a.appId === id)?.currency;
    const reason = transferBalance(
      rows.map((row, index) => ({ role: kind.transfer[index]!, amount: row.amount, currency: currencyOf(row.account_app_id) })),
    );
    if (reason) return fail("VALIDATION", "Transfer does not balance", { fields: { to: [reason] } });
  }
  return null;
}

async function createRows(rows: TransactionWrite[], context: string): Promise<ActionResult<Saved>> {
  const user = await requireSession();
  try {
    const model = await transactionModel();
    const created = await model.createMany(await toSheetWrites(rows));
    changed();
    // the other members hear of it after the answer (R2.8); a save outside a request has no one to tell
    try {
      after(() => pushInstant(user.id));
    } catch {
      // outside a request there is no one to tell
    }
    return ok({ appIds: created.map((row) => row.id) });
  } catch (error) {
    return storageFailed(context, error);
  }
}

/** linksProblem, with a Sheets failure turned into a STORAGE result. */
async function safeLinksProblem(
  rows: TransactionWrite[],
  kind: "single" | { transfer: TransferRole[] },
): Promise<ActionResult<never> | null> {
  try {
    return await linksProblem(rows, kind);
  } catch (error) {
    return storageFailed("transactions.links", error);
  }
}

export async function createTransaction(input: TransactionValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const rows = [toWrite(parsed.data)];
  return (await safeLinksProblem(rows, "single")) ?? createRows(rows, "transactions.create");
}

/**
 * Many plain transactions in one write (the REST API's bulk create, docs/18-REST-API.md): all or none.
 * Every row is checked first; a bad one fails the request with its position, `details.index`.
 */
export async function createTransactions(inputs: TransactionValues[]): Promise<ActionResult<Saved>> {
  await requireSession();
  if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > 200) return fail("VALIDATION", "Send 1 to 200 rows");
  const rows: TransactionWrite[] = [];
  for (const [index, input] of inputs.entries()) {
    const parsed = transactionInputSchema.safeParse(input);
    if (!parsed.success) {
      const failed = validationFailed(parsed.error);
      return failed.ok ? failed : fail("VALIDATION", `Row ${index} rejected`, { ...failed.error.details, index });
    }
    rows.push(toWrite(parsed.data));
  }
  // the lists are cached reads, so checking row by row costs no more than checking them together
  for (const [index, row] of rows.entries()) {
    const problem = await safeLinksProblem([row], "single");
    if (problem && !problem.ok) {
      return problem.error.code === "VALIDATION"
        ? fail("VALIDATION", `Row ${index} rejected`, { ...problem.error.details, index })
        : problem;
    }
  }
  return createRows(rows, "transactions.createMany");
}

export async function createTransfer(input: TransferValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transferInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const legs = transferLegs(parsed.data, newAppId());
  const writes = legs.map((leg) => leg.write);
  return (
    (await safeLinksProblem(writes, { transfer: legs.map((leg) => leg.role) })) ??
    createRows(writes, "transactions.createTransfer")
  );
}

export async function createSplit(input: SplitValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = splitInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  let lines = splitLines(parsed.data, newAppId());
  try {
    // the split form has no analytics field: office lines take the default here
    const [categories, analytics] = await Promise.all([listCategories(), listAnalyticsAccounts()]);
    lines = lines.map((line) => ({
      ...line,
      analytics_account_app_id: officeAnalyticsId(categories.find((c) => c.appId === line.category_app_id)?.type, analytics),
    }));
  } catch (error) {
    return storageFailed("transactions.createSplit", error);
  }
  return (await safeLinksProblem(lines, "single")) ?? createRows(lines, "transactions.createSplit");
}

/**
 * Changes one row, re-read by app_id first. A transfer or split leg is changed alone, so a
 * two-currency transfer keeps both real amounts (10: 3.2 #6). A new date moves the row to the
 * year spreadsheet of that date.
 */
export async function updateTransaction(
  appId: string,
  input: TransactionValues,
  dateHint?: Date,
): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const row = await findTransactionRow(appId, dateHint);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    if (isLinkedToLog(row)) return fail("LINKED", "Change it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id });
    const write = toWrite(parsed.data, row.group_id);
    const categories = await listCategories();
    const keepType = categories.find((c) => c.appId === row.category_app_id)?.type ?? "EXPENSE";
    const problem = await linksProblem([write], { keepType }, row);
    if (problem) return problem;
    const model = await transactionModel();
    // keep the group: editing a leg never detaches it from its transfer or split
    const [sheetWrite] = await toSheetWrites([write]);
    await model.updateById(appId, sheetWrite!, row.date);
    changed();
    return ok({ appIds: [appId] });
  } catch (error) {
    return storageFailed("transactions.update", error);
  }
}

/**
 * Many rows changed at once (the API's bulk PATCH), each like updateTransaction: one read of the rows,
 * each checked on its own, then one write for all that pass (was a read, checks and a write per row).
 * One result per item, in order; a failed write fails every item that was to be written.
 */
export async function updateTransactions(items: { appId: string; input: unknown }[]): Promise<ActionResult<Saved>[]> {
  await requireSession();
  if (!Array.isArray(items) || items.length === 0 || items.length > 200) return [fail("VALIDATION", "Send 1 to 200 rows")];
  try {
    const rows = new Map((await findTransactionRows(items.map((item) => item.appId))).map((row) => [row.id, row]));
    const categories = await listCategories();
    const results: (ActionResult<Saved> | null)[] = [];
    const passing: { index: number; row: TransactionRead; write: TransactionWrite }[] = [];
    for (const [index, item] of items.entries()) {
      const parsed = transactionInputSchema.safeParse(item.input);
      if (!parsed.success) {
        results.push(validationFailed(parsed.error));
        continue;
      }
      const row = rows.get(item.appId);
      if (!row) {
        results.push(fail("NOT_FOUND", "Transaction gone"));
        continue;
      }
      if (isLinkedToLog(row)) {
        results.push(fail("LINKED", "Change it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id }));
        continue;
      }
      const write = toWrite(parsed.data, row.group_id);
      const keepType = categories.find((c) => c.appId === row.category_app_id)?.type ?? "EXPENSE";
      // the lists are cached reads: checking row by row costs no extra query
      const problem = await linksProblem([write], { keepType }, row);
      results.push(problem);
      if (!problem) passing.push({ index, row, write });
    }
    if (passing.length) {
      try {
        const model = await transactionModel();
        const sheetWrites = await toSheetWrites(passing.map((p) => p.write));
        await updateEach(model, passing.map((p, i) => ({ id: p.row.id, data: sheetWrites[i]!, hint: p.row.date })) as never);
        changed();
        for (const p of passing) results[p.index] = ok({ appIds: [p.row.id] });
      } catch (error) {
        const failed = storageFailed("transactions.updateMany", error);
        for (const p of passing) results[p.index] = failed;
      }
    }
    return results as ActionResult<Saved>[];
  } catch (error) {
    return items.map(() => storageFailed("transactions.updateMany", error));
  }
}

/**
 * The rows of a group, checked to be editable as one: found, made by hand (not by a fuel or
 * maintenance log) and of the shape the form edits (groupShape). The types come from the categories.
 */
async function editableGroup(
  groupId: string,
  shape: "transfer" | "split",
): Promise<{ rows: TransactionRead[] } | ActionResult<never>> {
  const rows = await findGroupRows(groupId);
  if (rows.length === 0) return fail("NOT_FOUND", "Group gone");
  const log = rows.find(isLinkedToLog);
  if (log) return fail("LINKED", "Change it through its log", { sourceType: log.source_type, sourceAppId: log.source_app_id });
  const types = new Map((await listCategories()).map((c) => [c.appId, c.type]));
  if (groupShape(rows.map((row) => types.get(row.category_app_id)), false) !== shape)
    return fail("VALIDATION", "Not that kind of group", { fields: { group: ["shape"] } });
  return { rows };
}

/** The bill, debt and analytics links a row keeps when its group is edited as one. */
const keptLinks = (row: TransactionRead) => ({
  recurring_app_id: row.recurring_app_id,
  debt_app_id: row.debt_app_id,
  analytics_account_app_id: row.analytics_account_app_id,
});

/**
 * Writes a group edited as one: a write naming one of its rows changes that row, a write naming none
 * is added to the group, and a row no write names anymore is deleted.
 */
async function rewriteGroup(rows: TransactionRead[], writes: { appId?: string; write: TransactionWrite }[]) {
  const model = await transactionModel();
  const byId = new Map(rows.map((row) => [row.id, row]));
  const kept = new Set<string>();
  const sheetWrites = await toSheetWrites(writes.map((w) => w.write));
  const added: typeof sheetWrites = [];
  const changes: { id: string; data: (typeof sheetWrites)[number]; hint: Date }[] = [];
  for (const [index, { appId }] of writes.entries()) {
    const row = appId ? byId.get(appId) : undefined;
    if (!row) {
      added.push(sheetWrites[index]!);
      continue;
    }
    changes.push({ id: row.id, data: sheetWrites[index]!, hint: row.date });
    kept.add(row.id);
  }
  // the kept legs in one write, each with its own change (was one write per leg)
  await updateEach(model, changes as never);
  const created = added.length ? await model.createMany(added) : [];
  const gone = rows.filter((row) => !kept.has(row.id)).map((row) => row.id);
  if (gone.length > 0) await model.delete({ id: { in: gone } });
  return [...kept, ...created.map((row) => row.id)];
}

/**
 * Changes a whole transfer in one go (owner, 2026-12-05): its sources, destinations and fees, the
 * date, the person and the text. Rows keep their app_id, group_id and any bill, debt or analytics
 * link; a line added becomes a new row of the group, a line removed deletes its row. A new date moves
 * the rows to the year spreadsheet of that date.
 */
export async function updateTransfer(groupId: string, input: TransferValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = transferInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const found = await editableGroup(groupId, "transfer");
    if (!("rows" in found)) return found;
    const byId = new Map(found.rows.map((row) => [row.id, row]));
    const legs = transferLegs(parsed.data, groupId).map((leg) => {
      const row = leg.appId ? byId.get(leg.appId) : undefined;
      return { ...leg, write: row ? { ...leg.write, ...keptLinks(row) } : leg.write };
    });
    const problem = await linksProblem(
      legs.map((leg) => leg.write),
      { transfer: legs.map((leg) => leg.role) },
      found.rows,
    );
    if (problem) return problem;
    const appIds = await rewriteGroup(found.rows, legs);
    changed();
    return ok({ appIds });
  } catch (error) {
    return storageFailed("transactions.updateTransfer", error);
  }
}

/**
 * Changes a whole split in one go (owner, 2026-12-05). A line with the app_id of one of its rows
 * changes that row and keeps its bill, debt and analytics links; a line without one is added to the
 * group; a row no line names anymore is deleted.
 */
export async function updateSplit(groupId: string, input: SplitValues): Promise<ActionResult<Saved>> {
  await requireSession();
  const parsed = splitInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const found = await editableGroup(groupId, "split");
    if (!("rows" in found)) return found;
    const byId = new Map(found.rows.map((row) => [row.id, row]));
    const writes = splitLines(parsed.data, groupId).map((write, index) => {
      const appId = parsed.data.lines[index]!.appId;
      const row = appId ? byId.get(appId) : undefined;
      return { appId, write: row ? { ...write, ...keptLinks(row) } : write };
    });
    const problem = await linksProblem(
      writes.map((w) => w.write),
      "single",
      found.rows,
    );
    if (problem) return problem;
    const appIds = await rewriteGroup(found.rows, writes);
    changed();
    return ok({ appIds });
  } catch (error) {
    return storageFailed("transactions.updateSplit", error);
  }
}

/** What linking did: the rows now in one group, and whether it reads as a transfer or a split. */
export interface Linked extends Saved {
  groupId: string;
  shape: "transfer" | "split";
}

/**
 * Links rows entered one by one into one group (owner 2026-12-05), for example a transfer out of one
 * account that arrived in two, entered as three rows before transfers could be grouped. At most one
 * of the picked rows may already be in a group: the others then join that group (a fee found later
 * joins its transfer), and the whole group counts in the checks. Together the rows must share a date,
 * belong to no log, and make a transfer (balanced, groupShape) or a split. Only group_id is written.
 */
export async function linkRows(items: { appId: string; date: Date }[]): Promise<ActionResult<Linked>> {
  await requireSession();
  if (!Array.isArray(items) || items.length < 2 || items.length > 20) return fail("VALIDATION", "Pick 2 to 20 rows");
  try {
    // the picked rows in one read (was one per row)
    const found = new Map((await findTransactionRows(items.map((item) => item.appId))).map((row) => [row.id, row]));
    const picked: TransactionRead[] = [];
    for (const item of items) {
      const row = found.get(item.appId);
      if (!row) return fail("NOT_FOUND", "Transaction gone");
      if (!picked.includes(row)) picked.push(row);
    }
    const groups = new Set(picked.flatMap((row) => (row.group_id ? [row.group_id] : [])));
    if (groups.size > 1) return fail("VALIDATION", "Two groups", { fields: { group: ["grouped"] } });
    const joining = groups.size === 1 ? [...groups][0]! : null;
    // a group joined counts whole: its rows not picked are added to the check
    const rows = joining
      ? [...(await findGroupRows(joining)), ...picked.filter((row) => !row.group_id)]
      : picked;
    if (rows.length > 20) return fail("VALIDATION", "Too many rows", { fields: { group: ["shape"] } });
    if (joining && rows.every((row) => row.group_id === joining))
      return fail("VALIDATION", "Already one group", { fields: { group: ["grouped"] } });
    const log = rows.find(isLinkedToLog);
    if (log) return fail("LINKED", "A row belongs to a log", { sourceType: log.source_type, sourceAppId: log.source_app_id });
    const day = (row: TransactionRead) => row.date.toISOString().slice(0, 10);
    if (new Set(rows.map(day)).size > 1) return fail("VALIDATION", "Different dates", { fields: { group: ["dates"] } });
    const types = new Map((await listCategories()).map((c) => [c.appId, c.type]));
    const rowTypes = rows.map((row) => types.get(row.category_app_id));
    const shape = groupShape(rowTypes, false);
    if (!shape) return fail("VALIDATION", "Not a transfer or split", { fields: { group: ["shape"] } });
    if (shape === "transfer") {
      const accounts = await listAccounts();
      const reason = transferBalance(
        rows.map((row, index) => ({
          role: transferRoleOf(rowTypes[index])!,
          amount: row.amount,
          currency: accounts.find((a) => a.appId === row.account_app_id)?.currency,
        })),
      );
      if (reason) return fail("VALIDATION", "Transfer does not balance", { fields: { group: [reason] } });
    }
    const groupId = joining ?? newAppId();
    const model = await transactionModel();
    const joiningIds = rows.filter((row) => row.group_id !== groupId).map((row) => row.id);
    await model.update({ id: { in: joiningIds } }, { group_id: groupId });
    changed();
    return ok({ appIds: rows.map((row) => row.id), groupId, shape });
  } catch (error) {
    return storageFailed("transactions.link", error);
  }
}

/** Undoes linkRows: the rows of a group stand alone again. A group with a row made by a log stays. */
export async function unlinkGroup(groupId: string): Promise<ActionResult<Saved>> {
  await requireSession();
  try {
    const rows = await findGroupRows(groupId);
    if (rows.length === 0) return fail("NOT_FOUND", "Group gone");
    const log = rows.find(isLinkedToLog);
    if (log) return fail("LINKED", "A row belongs to a log", { sourceType: log.source_type, sourceAppId: log.source_app_id });
    const model = await transactionModel();
    await model.update({ id: { in: rows.map((row) => row.id) } }, { group_id: null });
    changed();
    return ok({ appIds: rows.map((row) => row.id) });
  } catch (error) {
    return storageFailed("transactions.unlink", error);
  }
}

/**
 * Hard delete after the screen's confirmation (10: 3.2 #12). A transfer or split goes as a whole,
 * so no half transfer is left behind. Rows made by a fuel or maintenance log are deleted there.
 */
export async function deleteTransaction(appId: string, dateHint?: Date): Promise<ActionResult<Saved>> {
  await requireSession();
  try {
    const row = await findTransactionRow(appId, dateHint);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    if (isLinkedToLog(row)) return fail("LINKED", "Delete it through its log", { sourceType: row.source_type, sourceAppId: row.source_app_id });
    const rows = row.group_id ? await findGroupRows(row.group_id) : [row];
    if (rows.some(isLinkedToLog)) return fail("LINKED", "A leg belongs to a log");
    const model = await transactionModel();
    await model.delete({ id: { in: rows.map((leg) => leg.id) } });
    changed();
    return ok({ appIds: rows.map((leg) => leg.id) });
  } catch (error) {
    return storageFailed("transactions.delete", error);
  }
}

/** What a bulk delete did: rows deleted, and selections left alone because a log made them or they were gone. */
export interface BulkDeleted extends Saved {
  skipped: number;
}

/**
 * Deletes the rows picked in the list (each one a plain row or a whole transfer or split), after the
 * screen's confirmation. A row made by a fuel or maintenance log, or already gone, is skipped and
 * counted instead of failing the rest.
 */
export async function deleteTransactions(items: { appId: string; date: Date }[]): Promise<ActionResult<BulkDeleted>> {
  await requireSession();
  if (!Array.isArray(items) || items.length === 0 || items.length > 200) return fail("VALIDATION", "Pick 1 to 200 rows");
  try {
    const model = await transactionModel();
    // the picked rows in one read, the rest of their transfers and splits in a second, then one delete
    // (was a read of every row of every year)
    const picked = await findTransactionRows([...new Set(items.map((item) => item.appId))]);
    const byId = new Map(picked.map((row) => [row.id, row]));
    const byGroup = new Map<string, TransactionRead[]>();
    for (const row of await findRowsOfGroups([...new Set(picked.flatMap((row) => (row.group_id ? [row.group_id] : [])))])) {
      const legs = byGroup.get(row.group_id!);
      if (legs) legs.push(row);
      else byGroup.set(row.group_id!, [row]);
    }
    const done = new Set<string>();
    let skipped = 0;
    for (const item of items) {
      if (done.has(item.appId)) continue;
      const row = byId.get(item.appId);
      const rows = row ? (row.group_id ? (byGroup.get(row.group_id) ?? [row]) : [row]) : [];
      if (rows.length === 0 || rows.some(isLinkedToLog)) {
        skipped++;
        continue;
      }
      for (const leg of rows) done.add(leg.id);
    }
    if (done.size > 0) {
      await model.delete({ id: { in: [...done] } });
      changed();
    }
    return ok({ appIds: [...done], skipped });
  } catch (error) {
    return storageFailed("transactions.deleteMany", error);
  }
}

/** The next page of the list, for the client's "Load more" and filter changes (R1.5). */
export async function fetchTransactionSummary(filter: TransactionFilter): Promise<ActionResult<FlowSummary>> {
  await requireSession();
  const parsed = transactionFilterSchema.safeParse(filter);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    return ok(await summarizeTransactions(parsed.data));
  } catch (error) {
    return storageFailed("transactions.summary", error);
  }
}

export async function fetchTransactions(
  filter: TransactionFilter,
  cursor: string | null,
): Promise<ActionResult<TransactionPage>> {
  await requireSession();
  const parsed = transactionFilterSchema.safeParse(filter);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    return ok(await listTransactions(parsed.data, cursor));
  } catch (error) {
    return storageFailed("transactions.list", error);
  }
}
