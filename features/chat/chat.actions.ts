"use server";

import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { undoneIds, type BotReply } from "@/features/assistant";
import { requireAccess } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { fullName, isGroup, listCategories, normalizeKeyword, saveCategory } from "@/features/categories";
import { getTransaction, updateTransaction } from "@/features/transactions";
import { toIsoDay } from "@/lib/dates";
import { startOfDay } from "./chat.days";
import { recordEvent } from "./chat.events";
import { handleMessage, handlePick, handleUndo, type Sent } from "./chat.service";
import { appendMessage, chatDaysOfMonth, readMessages, type ChatMessage } from "./chat.store";

// The chat's write side (C5), a beta for every member: every action checks the session itself, because a
// page check does not stop a direct call. A picked model must be one the picker offers (assistant.gateway). The bot answers in the same request, and a reply that waits for
// a tap or an Undo is only honoured while it is the last message, so a double tap saves once.

/** The chat's work is in chat.service.ts; each action checks the role, then calls it. */
export async function sendMessage(input: string, model?: string, ai?: boolean): Promise<Sent> {
  return handleMessage(await requireAccess("member"), input, model, ai === true);
}

/** A tap on an option under an `ask`. */
export async function pickOption(input: { messageId: string; appId: string }): Promise<Sent> {
  return handlePick(await requireAccess("member"), input);
}

/** Undo of a saved transaction (Q115): deletes the row the bot made, once. */
export async function undoSave(messageId: string): Promise<Sent> {
  return handleUndo(await requireAccess("member"), messageId);
}

const dayText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthText = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** The messages from a day on (the date jump), or the latest when no day is given. */
export async function chatFrom(day?: string): Promise<ActionResult<{ messages: ChatMessage[] }>> {
  const user = await requireAccess("member");
  if (day !== undefined && !dayText.safeParse(day).success) return fail("VALIDATION", "Bad day");
  try {
    return ok({ messages: await readMessages(user.id, 60, day ? startOfDay(day, user.timezone) : undefined) });
  } catch (error) {
    return storageFailed("chat.from", error);
  }
}

/** The days of a month that have chat, for the dots on the jump calendar. */
export async function chatDays(month: string): Promise<ActionResult<{ days: string[] }>> {
  const user = await requireAccess("member");
  if (!monthText.safeParse(month).success) return fail("VALIDATION", "Bad month");
  try {
    return ok({ days: await chatDaysOfMonth(user.id, month, user.timezone) });
  } catch (error) {
    return storageFailed("chat.days", error);
  }
}

const correction = z.object({ messageId: z.uuid(), field: z.enum(["account", "category"]), appId: z.string().min(1).max(64) });

/**
 * The member fixed the category or account of a saved transaction from its chips. The name is looked up here by
 * id (never taken from the browser), the transaction goes through the transactions feature's own update, and the
 * fix is kept as a reply and as feedback. The nightly job then learns the words from the corrected row.
 */
export async function correctSave(input: { messageId: string; field: "account" | "category"; appId: string }): Promise<Sent> {
  const user = await requireAccess("member");
  const parsed = correction.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Bad choice");
  const { messageId, field, appId } = parsed.data;
  try {
    const messages = await readMessages(user.id);
    const saved = messages.find((m) => m.id === messageId);
    if (!saved || saved.payload.author !== "bot" || saved.payload.reply.kind !== "saved") return fail("NOT_FOUND", "Nothing to change");
    const transactionId = saved.payload.reply.appId;
    const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));
    if (undoneIds(replies).has(transactionId)) return fail("CONFLICT", "Already undone");
    let name: string | undefined;
    if (field === "account") name = (await listAccounts()).find((a) => a.appId === appId && a.active)?.name;
    else {
      const categories = await listCategories();
      const found = categories.find((c) => c.appId === appId && c.active && !isGroup(c, categories));
      name = found ? fullName(found, categories) : undefined;
    }
    if (!name) return fail("VALIDATION", "Not one of the options");
    const row = await getTransaction(transactionId);
    if (!row) return fail("NOT_FOUND", "Transaction gone");
    const result = await updateTransaction(transactionId, {
      date: toIsoDay(row.date),
      person: row.person,
      categoryAppId: field === "category" ? appId : row.categoryAppId,
      accountAppId: field === "account" ? appId : row.accountAppId,
      amount: row.amount,
      description: row.description,
      recurringAppId: row.recurringAppId,
      debtAppId: row.debtAppId,
      analyticsAccountAppId: row.analyticsAccountAppId,
    });
    if (!result.ok) return fail(result.error.code, "Could not change it");
    const reply: BotReply = { kind: "corrected", appId: transactionId, field, name };
    const bot = await appendMessage(user.id, { author: "bot", reply });
    await recordEvent(user.id, bot.id, reply);
    return ok({ bot });
  } catch (error) {
    return storageFailed("chat.correct", error);
  }
}

const keywordInput = z.object({ categoryAppId: z.string().min(1).max(64), phrase: z.string().trim().min(2).max(200) });

/** Teaches the dictionary a phrase the bot could not read: it joins the category's keywords (Settings → Categories). */
export async function addKeyword(input: { categoryAppId: string; phrase: string }): Promise<ActionResult<{ category: string }>> {
  await requireAccess("developer");
  const parsed = keywordInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Bad keyword");
  try {
    const category = (await listCategories()).find((c) => c.appId === parsed.data.categoryAppId && c.active);
    if (!category) return fail("NOT_FOUND", "Category gone");
    const keyword = normalizeKeyword(parsed.data.phrase).slice(0, 40).trim();
    if (keyword.length < 2) return fail("VALIDATION", "Too short");
    const saved = await saveCategory(category.appId, {
      name: category.name,
      type: category.type,
      inReports: category.inReports,
      inWealth: category.inWealth,
      parentAppId: category.parentAppId,
      remarks: category.remarks,
      icon: category.icon,
      keywords: [...category.keywords, keyword],
    });
    if (!saved.ok) return saved.error.details?.category ? fail("CONFLICT", "That word belongs to another category", saved.error.details) : fail(saved.error.code, "Could not add it");
    return ok({ category: category.name });
  } catch (error) {
    return storageFailed("chat.keyword", error);
  }
}
