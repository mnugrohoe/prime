import "server-only";
import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { chooseOption, replyTo, undoneIds, type BotReply, type Named } from "@/features/assistant";
import type { CurrentUser } from "@/features/auth";
import { deleteTransaction } from "@/features/transactions";
import { recordLog } from "@/lib/app-log";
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

export async function handleMessage(user: CurrentUser, input: string, model?: string): Promise<Sent> {
  const parsed = text.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Write a message of 1 to 500 characters");
  try {
    // the member's last line, to tell a rephrase from a new question (opened here, never stored again)
    const recent = await readMessages(user.id, 20);
    const lastLine = recent.findLast((m) => m.payload.author === "member");
    // a question the bot is still waiting on: only when it is the very last message
    const tail = recent.at(-1)?.payload;
    const pending = tail?.author === "bot" && tail.reply.kind === "ask" ? { field: tail.reply.field, draft: tail.reply.draft, done: tail.reply.done, rest: tail.reply.rest } : undefined;
    const before = lastLine?.payload.author === "member" ? { text: lastLine.payload.text, at: lastLine.at } : undefined;
    const previous = recent
      .flatMap((m) => (m.payload.author === "member" && Date.now() - Date.parse(m.at) < CONTEXT_MS ? [m.payload.text] : []))
      .slice(-CONTEXT_LINES);
    const member = await appendMessage(user.id, { author: "member", text: parsed.data });
    // a failing read or save becomes an error reply, never a message that went unanswered
    const { hooks, attempts } = await fallbackHooks(user.id, typeof model === "string" ? model.slice(0, 80) : undefined).catch(async (error) => {
      // the model is skipped, never the reply; the log says why (a stale database client or a missing table shows up here)
      await recordLog("chat.fallback", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
      return { hooks: undefined, attempts: [] };
    });
    const reply: BotReply = await replyTo(user, parsed.data, pending, hooks, previous).catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    const bot = await appendMessage(user.id, { author: "bot", reply });
    await recordEvent(user.id, bot.id, reply);
    await recordFallbacks(user.id, member.id, bot.id, attempts);
    if (isRepeat(before, parsed.data, Date.now())) await recordRepeat(user.id, bot.id);
    return ok({ member, bot });
  } catch (error) {
    return storageFailed("chat.send", error);
  }
}

/** A tap on an option under an `ask`. */
export async function handlePick(user: CurrentUser, input: { messageId: string; appId: string }): Promise<Sent> {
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

