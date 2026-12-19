import "server-only";
import { listAccounts } from "@/features/accounts";
import type { CurrentUser } from "@/features/auth";
import { fullName, listCategories } from "@/features/categories";
import { getTransaction, updateTransaction } from "@/features/transactions";
import { toIsoDay } from "@/lib/dates";
import { isTransfer } from "@/lib/domain";
import type { BotReply, EntryState } from "./assistant.draft";
import { planCorrection, targetOf, type Change, type SavedRef } from "./assistant.correct";
import { isUnlink, linkNames, readLinkTarget } from "./assistant.links";
import { linkContext, readerContext } from "./assistant.reply";
import { isCancel, isDelete } from "./assistant.words";

// Changing a saved entry from the chat (owner 2026-12-16): the row is read again, changed through the
// transactions feature's own update, and the reply shows it before and after.

/** `saved` are this conversation's entries that still stand, oldest first. */
export async function reviseSaved(user: CurrentUser, message: string, saved: (SavedRef & { group: string })[]): Promise<BotReply> {
  const { target, change } = planCorrection(message, await readerContext(user), saved);
  // "hapus kopi": the entry is named back and the member confirms; nothing is deleted on this line (UX-A8)
  if (isDelete(message)) {
    if (!target) return { kind: "error", code: "no_target" };
    if (target === "which") return { kind: "error", code: "which_entry" };
    const found = await stateOf(target.appId);
    if (!found) return { kind: "error", code: "no_target" };
    if (found.transfer) return { kind: "error", code: "transfer" };
    const { state } = found;
    return { kind: "confirmDelete", appId: target.appId, amount: state.amount, currency: state.currency, date: state.date, account: state.account, category: state.category, description: state.description };
  }
  if (isCancel(message)) return { kind: "error", code: "use_undo" };
  if (!target) return { kind: "error", code: "no_target" };
  if (target === "which") return { kind: "error", code: "which_entry" };
  return change ? applyChange(target.appId, change) : { kind: "error", code: "no_change" };
}

/** "link ke parkee", "lepas link": ties a saved entry to a bill, a debt or a label, or takes its links off. */
export async function linkSaved(user: CurrentUser, message: string, saved: (SavedRef & { group: string })[]): Promise<BotReply> {
  const off = isUnlink(message);
  const known = await linkContext(await readerContext(user));
  const wanted = off ? null : readLinkTarget(message, known);
  if (!off && !wanted) return { kind: "error", code: "link_unknown" };
  // only the words before "ke" name an entry; an entry that is named and not found is never swapped for the latest
  const item = wanted?.item ?? "";
  const target = item ? (saved.findLast((s) => s.description.toLowerCase().split(/\s+/).some((w) => item.toLowerCase().split(/\s+/).includes(w))) ?? null) : targetOf("", saved);
  if (!target) return { kind: "error", code: "no_target" };
  if (target === "which") return { kind: "error", code: "which_entry" };
  const found = await stateOf(target.appId);
  if (!found) return { kind: "error", code: "no_target" };
  if (found.transfer) return { kind: "error", code: "transfer" };
  const { row } = found;
  const links = wanted?.links;
  const after = {
    recurringAppId: off ? null : (links?.bill?.appId ?? row.recurringAppId),
    debtAppId: off ? null : (links?.debt?.appId ?? row.debtAppId),
    analyticsAccountAppId: off ? null : (links?.label?.appId ?? row.analyticsAccountAppId),
  };
  const result = await updateTransaction(target.appId, {
    date: toIsoDay(row.date),
    person: row.person,
    categoryAppId: row.categoryAppId,
    accountAppId: row.accountAppId,
    amount: row.amount,
    description: row.description ?? "",
    ...after,
  });
  if (!result.ok) return { kind: "error", code: result.error.code };
  return { kind: "linked", appId: target.appId, names: linkNames({ bill: known.bills.find((b) => b.appId === after.recurringAppId), debt: known.debts.find((d) => d.appId === after.debtAppId), label: known.labels.find((l) => l.appId === after.analyticsAccountAppId) }) };
}

async function stateOf(appId: string) {
  const [row, accounts, categories] = await Promise.all([getTransaction(appId), listAccounts(), listCategories()]);
  if (!row) return null;
  const account = accounts.find((a) => a.appId === row.accountAppId);
  const category = categories.find((c) => c.appId === row.categoryAppId);
  const state: EntryState = {
    date: toIsoDay(row.date),
    amount: row.amount,
    currency: account?.currency ?? "IDR",
    accountAppId: row.accountAppId,
    account: account?.name ?? "?",
    categoryAppId: row.categoryAppId,
    category: category ? fullName(category, categories) : "?",
    description: row.description ?? "",
  };
  return { row, state, transfer: category ? isTransfer(category.type) : false };
}

export async function applyChange(appId: string, change: Change): Promise<BotReply> {
  const found = await stateOf(appId);
  if (!found) return { kind: "error", code: "no_target" };
  // one leg of a transfer cannot change alone without unbalancing it
  if (found.transfer) return { kind: "error", code: "transfer" };
  const { row, state } = found;
  const result = await updateTransaction(appId, {
    date: change.date ?? state.date,
    person: row.person,
    categoryAppId: change.category?.appId ?? row.categoryAppId,
    accountAppId: change.account?.appId ?? row.accountAppId,
    amount: change.amount ?? row.amount,
    description: row.description ?? "",
    recurringAppId: row.recurringAppId,
    debtAppId: row.debtAppId,
    analyticsAccountAppId: row.analyticsAccountAppId,
  });
  if (!result.ok) return { kind: "error", code: result.error.code };
  const after = await stateOf(appId);
  return after ? { kind: "revised", appId, before: state, after: after.state } : { kind: "error", code: "failed" };
}

/** Puts a revision back, only while the row is still as the revision left it. */
export async function revert(revised: Extract<BotReply, { kind: "revised" }>): Promise<BotReply> {
  const now = await stateOf(revised.appId);
  const { after, before } = revised;
  if (!now || (["date", "amount", "accountAppId", "categoryAppId"] as const).some((k) => now.state[k] !== after[k])) return { kind: "error", code: "changed_since" };
  return applyChange(revised.appId, {
    date: before.date,
    amount: before.amount,
    account: { appId: before.accountAppId, name: before.account },
    category: { appId: before.categoryAppId, name: before.category },
  });
}
