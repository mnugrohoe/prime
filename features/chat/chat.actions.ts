"use server";

import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { chooseOption, replyTo, undoneIds, type BotReply, type Named } from "@/features/assistant";
import { requireAccess } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { fullName, isGroup, listCategories, normalizeKeyword, saveCategory } from "@/features/categories";
import { deleteTransaction, getTransaction, updateTransaction } from "@/features/transactions";
import { toIsoDay } from "@/lib/dates";
import { recordLog } from "@/lib/app-log";
import { startOfDay } from "./chat.days";
import { isRepeat } from "./chat.events.rules";
import { recordEvent, recordRepeat } from "./chat.events";
import { fallbackHooks, recordFallbacks, recordVerdict } from "./chat.fallback";
import { appendMessage, chatDaysOfMonth, readMessages, type ChatMessage } from "./chat.store";

// The chat's write side (C5), a beta for Developers only: every action checks the role itself, because a
// page check does not stop a direct call. The bot answers in the same request, and a reply that waits for
// a tap or an Undo is only honoured while it is the last message, so a double tap saves once.

const MAX_LENGTH = 500;
const text = z.string().trim().min(1).max(MAX_LENGTH);

type Sent = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

export async function sendMessage(input: string, model?: string): Promise<Sent> {
  const user = await requireAccess("developer");
  const parsed = text.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Write a message of 1 to 500 characters");
  try {
    // the member's last line, to tell a rephrase from a new question (opened here, never stored again)
    const recent = await readMessages(user.id, 4);
    const lastLine = recent.findLast((m) => m.payload.author === "member");
    // a question the bot is still waiting on: only when it is the very last message
    const tail = recent.at(-1)?.payload;
    const pending = tail?.author === "bot" && tail.reply.kind === "ask" ? { field: tail.reply.field, draft: tail.reply.draft, done: tail.reply.done, rest: tail.reply.rest } : undefined;
    const before = lastLine?.payload.author === "member" ? { text: lastLine.payload.text, at: lastLine.at } : undefined;
    const member = await appendMessage(user.id, { author: "member", text: parsed.data });
    // a failing read or save becomes an error reply, never a message that went unanswered
    const { hooks, attempts } = await fallbackHooks(user.id, typeof model === "string" ? model.slice(0, 80) : undefined).catch(async (error) => {
      // the model is skipped, never the reply; the log says why (a stale database client or a missing table shows up here)
      await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
      return { hooks: undefined, attempts: [] };
    });
    const reply: BotReply = await replyTo(user, parsed.data, pending, hooks).catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    const bot = await appendMessage(user.id, { author: "bot", reply });
    await recordEvent(user.id, bot.id, reply);
    await recordFallbacks(user.id, member.id, bot.id, attempts);
    if (isRepeat(before, parsed.data, Date.now())) await recordRepeat(user.id, bot.id);
    return ok({ member, bot });
  } catch (error) {
    return storageFailed("chat.send", error);
  }
}

const choice = z.object({ messageId: z.uuid(), appId: z.string().min(1).max(64) });

/** A tap on an option under an `ask`. */
export async function pickOption(input: { messageId: string; appId: string }): Promise<Sent> {
  const user = await requireAccess("developer");
  const parsed = choice.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Bad choice");
  try {
    const messages = await readMessages(user.id);
    const last = messages.at(-1);
    if (!last || last.id !== parsed.data.messageId || last.payload.author !== "bot" || last.payload.reply.kind !== "ask") {
      return fail("CONFLICT", "That question was answered already");
    }
    const ask = last.payload.reply;
    const option: Named | undefined = ask.options.find((o) => o.appId === parsed.data.appId);
    if (!option || (ask.field !== "account" && ask.field !== "category")) return fail("VALIDATION", "Not one of the options");
    const reply = await chooseOption(user, ask, ask.field, option).catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    const bot = await appendMessage(user.id, { author: "bot", reply });
    await recordEvent(user.id, bot.id, reply);
    await recordVerdict(user.id, last.id, parsed.data.appId);
    return ok({ bot });
  } catch (error) {
    return storageFailed("chat.pick", error);
  }
}

/** Undo of a saved transaction (Q115): deletes the row the bot made, once. */
export async function undoSave(messageId: string): Promise<Sent> {
  const user = await requireAccess("developer");
  if (!z.uuid().safeParse(messageId).success) return fail("VALIDATION", "Bad message");
  try {
    const messages = await readMessages(user.id);
    const saved = messages.find((m) => m.id === messageId);
    const savedReply = saved?.payload.author === "bot" ? saved.payload.reply : null;
    if (!savedReply || (savedReply.kind !== "saved" && savedReply.kind !== "savedMany")) return fail("NOT_FOUND", "Nothing to undo");
    const ids = savedReply.kind === "saved" ? [savedReply.appId] : savedReply.items.map((item) => item.appId);
    const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));
    const gone = undoneIds(replies);
    const todo = ids.filter((id) => !gone.has(id));
    if (todo.length === 0) return fail("CONFLICT", "Already undone");
    // a row already gone counts as undone; any other failure stops with an error
    let failed: string | null = null;
    for (const id of todo) {
      const deleted = await deleteTransaction(id);
      if (!deleted.ok && deleted.error.code !== "NOT_FOUND") failed = deleted.error.code;
    }
    const reply: BotReply = failed === null ? { kind: "undone", appId: ids[0]!, ...(ids.length > 1 ? { appIds: ids } : {}) } : { kind: "error", code: failed };
    const bot = await appendMessage(user.id, { author: "bot", reply });
    await recordEvent(user.id, bot.id, reply);
    return ok({ bot });
  } catch (error) {
    return storageFailed("chat.undo", error);
  }
}

const dayText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthText = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** The messages from a day on (the date jump), or the latest when no day is given. */
export async function chatFrom(day?: string): Promise<ActionResult<{ messages: ChatMessage[] }>> {
  const user = await requireAccess("developer");
  if (day !== undefined && !dayText.safeParse(day).success) return fail("VALIDATION", "Bad day");
  try {
    return ok({ messages: await readMessages(user.id, 60, day ? startOfDay(day, user.timezone) : undefined) });
  } catch (error) {
    return storageFailed("chat.from", error);
  }
}

/** The days of a month that have chat, for the dots on the jump calendar. */
export async function chatDays(month: string): Promise<ActionResult<{ days: string[] }>> {
  const user = await requireAccess("developer");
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
  const user = await requireAccess("developer");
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
