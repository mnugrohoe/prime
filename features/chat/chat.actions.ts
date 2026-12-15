"use server";

import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { chooseOption, replyTo, undoneIds, type BotReply, type Named } from "@/features/assistant";
import { requireAccess } from "@/features/auth";
import { deleteTransaction } from "@/features/transactions";
import { appendMessage, readMessages, type ChatMessage } from "./chat.store";

// The chat's write side (C5), a beta for Developers only: every action checks the role itself, because a
// page check does not stop a direct call. The bot answers in the same request, and a reply that waits for
// a tap or an Undo is only honoured while it is the last message, so a double tap saves once.

const MAX_LENGTH = 500;
const text = z.string().trim().min(1).max(MAX_LENGTH);

type Sent = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

export async function sendMessage(input: string): Promise<Sent> {
  const user = await requireAccess("developer");
  const parsed = text.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Write a message of 1 to 500 characters");
  try {
    const member = await appendMessage(user.id, { author: "member", text: parsed.data });
    // a failing read or save becomes an error reply, never a message that went unanswered
    const reply: BotReply = await replyTo(user, parsed.data).catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    return ok({ member, bot: await appendMessage(user.id, { author: "bot", reply }) });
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
    const reply = await chooseOption(user, ask.draft, ask.field, option).catch(() => ({ kind: "error", code: "failed" }) as BotReply);
    return ok({ bot: await appendMessage(user.id, { author: "bot", reply }) });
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
    if (!saved || saved.payload.author !== "bot" || saved.payload.reply.kind !== "saved") return fail("NOT_FOUND", "Nothing to undo");
    const appId = saved.payload.reply.appId;
    const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));
    if (undoneIds(replies).has(appId)) return fail("CONFLICT", "Already undone");
    const deleted = await deleteTransaction(appId);
    const reply: BotReply = deleted.ok || deleted.error.code === "NOT_FOUND" ? { kind: "undone", appId } : { kind: "error", code: deleted.error.code };
    return ok({ bot: await appendMessage(user.id, { author: "bot", reply }) });
  } catch (error) {
    return storageFailed("chat.undo", error);
  }
}
