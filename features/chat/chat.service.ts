import "server-only";
import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { chooseOption, isCorrection, isDelete, isLinking, isNo, isYes, linkSaved, replyTo, revert, reviseSaved, undoneIds, type BotReply, type Named, type ReplyTrace } from "@/features/assistant";
import type { CurrentUser } from "@/features/auth";
import { deleteTransaction } from "@/features/transactions";
import { recordLog } from "@/lib/app-log";
import { openQuestion } from "./chat.context";
import { isRepeat } from "./chat.events.rules";
import { recordEvent, recordRepeat } from "./chat.events";
import { fallbackHooks, recordFallbacks, recordVerdict } from "./chat.fallback";
import { appendMessage, readMessages, type ChatMessage } from "./chat.store";

// The chat's work for one member, whoever the door is: the app's server actions (chat.actions.ts) and the Telegram
// webhook both call these with the member they already checked. Nothing here reads a session; the deeper reads and
// saves do, so a caller with no cookie runs these inside `runAsApi` (lib/api-context.ts).

const MAX_LENGTH = 500;
/** How far back the conversation still counts: the member's own lines, for follow-ups and the model. */
const CONTEXT_MS = 30 * 60_000;
const CONTEXT_LINES = 6;
const text = z.string().trim().min(1).max(MAX_LENGTH);
const choice = z.object({ messageId: z.uuid(), appId: z.string().min(1).max(64) });

export type Sent = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

/** The entries this conversation saved and did not undo, oldest first. Items saved together share a group. */
function standing(messages: ChatMessage[]) {
  const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [{ id: m.id, reply: m.payload.reply }] : []));
  const gone = undoneIds(replies.map((r) => r.reply));
  return replies.flatMap(({ id, reply }) => {
    const items = reply.kind === "saved" ? [reply] : reply.kind === "savedMany" ? reply.items : [];
    return items.filter((i) => !gone.has(i.appId)).map((i) => ({ appId: i.appId, description: i.description, category: i.category, group: id }));
  });
}

/** `ai`: the member was not satisfied with the dictionary's answer, so the model is asked first (the bypass, owner 2026-12-18). */
export async function handleMessage(user: CurrentUser, input: string, model?: string, ai = false): Promise<Sent> {
  const parsed = text.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Write a message of 1 to 500 characters");
  try {
    // the member's last line, to tell a rephrase from a new question (opened here, never stored again)
    // far enough back that a correction still finds its entry after several other lines
    const recent = await readMessages(user.id, 60);
    const lastLine = recent.findLast((m) => m.payload.author === "member");
    // a question the bot is still waiting on stays open over a few other lines, until something is saved
    const open = openQuestion(recent);
    const pending = open ? { field: open.field, draft: open.draft, done: open.done, rest: open.rest } : undefined;
    const before = lastLine?.payload.author === "member" ? { text: lastLine.payload.text, at: lastLine.at } : undefined;
    const previous = recent
      .flatMap((m) => (m.payload.author === "member" && Date.now() - Date.parse(m.at) < CONTEXT_MS ? [m.payload.text] : []))
      .slice(-CONTEXT_LINES);
    const member = await appendMessage(user.id, { author: "member", text: parsed.data });
    // a "delete it?" is open while it is the last line: a typed yes or no counts as much as a tap (Telegram has no button)
    const asked = recent.at(-1);
    if (asked?.payload.author === "bot" && asked.payload.reply.kind === "confirmDelete" && (isYes(parsed.data) || isNo(parsed.data))) {
      const bot = isYes(parsed.data) ? await deleteConfirmed(user, asked.payload.reply) : await keepReply(user);
      return ok({ member, bot });
    }
    // a failing read or save becomes an error reply, never a message that went unanswered
    const { hooks, attempts, reservations } = await fallbackHooks(user.id, typeof model === "string" ? model.slice(0, 80) : undefined).catch(async (error) => {
      // the model is skipped, never the reply; the log says why (a stale database client or a missing table shows up here)
      await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
      return { hooks: undefined, attempts: [], reservations: [] };
    });
    const trace: ReplyTrace = {};
    // "lepas link" also starts like a delete, so links are read before corrections
    const answer = isLinking(parsed.data) ? linkSaved(user, parsed.data, standing(recent)) : !pending && (isCorrection(parsed.data) || (isDelete(parsed.data) && standing(recent).length > 0)) ? reviseSaved(user, parsed.data, standing(recent)) : replyTo(user, parsed.data, pending, hooks, previous, trace, ai);
    const reply: BotReply = await answer.catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    // the model that read the message (null when the dictionary settled it) and how sure the dictionary was
    const readBy = attempts.findLast((a) => (a.outcome === "valid" || a.result) && a.model)?.model ?? undefined;
    // the tools the dictionary ran, then the ones the model called by name (its answer reads the same read tools)
    const toolsRan = [...(trace.tools ?? []), ...attempts.flatMap((a) => (a.tools ?? []).map((tool) => ({ tool })))];
    const bot = await appendMessage(user.id, { author: "bot", reply, meta: { ...(trace.confidence !== undefined ? { confidence: trace.confidence, steps: trace.steps, ...(trace.shape ? { shape: trace.shape } : {}) } : {}), ...(readBy ? { model: readBy } : {}), ...(toolsRan.length ? { tools: toolsRan } : {}) } });
    await recordEvent(user.id, bot.id, reply);
    await recordFallbacks(user.id, member.id, bot.id, attempts, reservations);
    if (isRepeat(before, parsed.data, Date.now())) await recordRepeat(user.id, bot.id);
    return ok({ member, bot });
  } catch (error) {
    return storageFailed("chat.send", error);
  }
}

/** The entry is deleted after the member said yes, by the transactions feature's own delete (it checks the row and its logs). */
async function deleteConfirmed(user: CurrentUser, ask: Extract<BotReply, { kind: "confirmDelete" }>): Promise<ChatMessage> {
  const deleted = await deleteTransaction(ask.appId);
  // a row already gone counts as deleted; any other failure says so
  const reply: BotReply = deleted.ok || deleted.error.code === "NOT_FOUND" ? { kind: "undone", appId: ask.appId } : { kind: "error", code: deleted.error.code === "LINKED" ? "linked" : deleted.error.code };
  const bot = await appendMessage(user.id, { author: "bot", reply });
  await recordEvent(user.id, bot.id, reply);
  return bot;
}

async function keepReply(user: CurrentUser): Promise<ChatMessage> {
  const bot = await appendMessage(user.id, { author: "bot", reply: { kind: "error", code: "kept" } });
  return bot;
}

/** A tap on an option under an `ask`, or Keep under a delete question. */
export async function handlePick(user: CurrentUser, input: { messageId: string; appId: string }): Promise<Sent> {
  const parsed = choice.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Bad choice");
  try {
    const messages = await readMessages(user.id);
    const last = messages.at(-1);
    if (last && last.id === parsed.data.messageId && last.payload.author === "bot" && last.payload.reply.kind === "confirmDelete" && parsed.data.appId === "keep") {
      return ok({ bot: await keepReply(user) });
    }
    if (!last || last.id !== parsed.data.messageId || last.payload.author !== "bot" || last.payload.reply.kind !== "ask") {
      return fail("CONFLICT", "That question was answered already");
    }
    const ask = last.payload.reply;
    const option: Named | undefined = ask.options.find((o) => o.appId === parsed.data.appId);
    if (!option || ask.field === "date") return fail("VALIDATION", "Not one of the options");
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
export async function handleUndo(user: CurrentUser, messageId: string): Promise<Sent> {
  if (!z.uuid().safeParse(messageId).success) return fail("VALIDATION", "Bad message");
  try {
    const messages = await readMessages(user.id);
    const saved = messages.find((m) => m.id === messageId);
    const savedReply = saved?.payload.author === "bot" ? saved.payload.reply : null;
    if (savedReply?.kind === "revised") {
      // only the newest reply can be taken back, so a double tap does nothing
      if (messages.at(-1)?.id !== messageId) return fail("CONFLICT", "Already answered");
      const reply = await revert(savedReply);
      const bot = await appendMessage(user.id, { author: "bot", reply });
      await recordEvent(user.id, bot.id, reply);
      return ok({ bot });
    }
    if (savedReply?.kind === "confirmDelete") {
      // Delete under the question: only while it is the newest reply, so a double tap deletes once
      if (messages.at(-1)?.id !== messageId) return fail("CONFLICT", "Already answered");
      return ok({ bot: await deleteConfirmed(user, savedReply) });
    }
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

