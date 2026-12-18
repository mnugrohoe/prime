import "server-only";
import { after } from "next/server";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { defaultLocale, hasLocale, intlLocales } from "@/lib/i18n/config";
import { recordLog } from "@/lib/app-log";
import { runAsApi } from "@/lib/api-context";
import { canAccess } from "@/lib/roles";
import { toCurrentUser, type CurrentUser } from "@/features/auth";
import { findUserById, findUserSettings } from "@/features/users";
import type { NumberFormat } from "@/lib/money";
import type { ChatDoor } from "./telegram.door";
import { answerTap, clearButtons, sendText, showTyping } from "./telegram.api";
import { alreadySeen, consumeLinkCode, linkedUserId, mayTryCode, recordBadCode, unlinkChat } from "./telegram.store";
import { escapeHtml, helpLines, parseCommand, parseTap, renderReply, updateSchema, type TelegramUpdate } from "./telegram.rules";

// The Telegram door (C6, Q126): the same chat the app has, for a member whose Telegram chat was linked from the app.
// The webhook route answers Telegram at once and runs this after the response. Everything the member can do here is
// what handleMessage, handlePick and handleUndo do for the app, run as that member (runAsApi).

/** The model Telegram uses: none (the dictionary alone) unless GEMINI_MODEL (or AI_GATEWAY_MODEL) names one; there is no picker here. */
const modelChoice = () => process.env.GEMINI_MODEL || (process.env.AI_GATEWAY_MODEL ? `gw:${process.env.AI_GATEWAY_MODEL}` : "off");

export async function handleUpdate(raw: unknown, door: ChatDoor): Promise<void> {
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return;
  const update = parsed.data;
  try {
    if (await alreadySeen(update.update_id)) return;
    if (update.callback_query) await handleTap(update.callback_query, door);
    else if (update.message?.text) await handleText(update.message, door);
  } catch (error) {
    // the update's text is never logged
    await recordLog("telegram.update", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
}

type Message = NonNullable<TelegramUpdate["message"]>;
type Tap = NonNullable<TelegramUpdate["callback_query"]>;

async function memberFor(chatId: number): Promise<CurrentUser | null> {
  const id = await linkedUserId(chatId);
  const user = id ? await findUserById(id) : null;
  return user && !user.adminLocked ? toCurrentUser(user) : null;
}

async function handleText(message: Message, door: ChatDoor) {
  const chatId = message.chat.id;
  // a private chat only, and only the person the chat belongs to (in a private chat the two ids are the same)
  if (message.chat.type !== "private" || message.from?.id !== chatId || message.from.is_bot) {
    if (message.chat.type !== "private") await sendText(chatId, escapeHtml(helpLines.groups));
    return;
  }
  const text = message.text!.trim();
  const command = parseCommand(text);
  if (command?.command === "start" && command.arg) {
    // wrong codes are counted, so guessing another member's live code is bounded (Cloudflare audit F-06b550de63)
    if (!(await mayTryCode(chatId))) {
      await sendText(chatId, escapeHtml(helpLines.tooManyCodes));
      return;
    }
    const userId = await consumeLinkCode(command.arg, chatId);
    if (!userId) await recordBadCode(chatId);
    await sendText(chatId, escapeHtml(userId ? helpLines.linkedNow : helpLines.badCode));
    return;
  }
  if (command?.command === "stop") {
    await unlinkChat(chatId);
    await sendText(chatId, escapeHtml(helpLines.stopped));
    return;
  }
  const user = await memberFor(chatId);
  if (!user) {
    await sendText(chatId, escapeHtml(helpLines.unlinked));
    return;
  }
  if (!canAccess(user.role, "developer")) {
    await sendText(chatId, escapeHtml(helpLines.beta));
    return;
  }
  if (command) {
    await sendText(chatId, escapeHtml(helpLines.linked));
    return;
  }
  const [messages, settings] = await Promise.all([messagesFor(user.locale), findUserSettings(user.id)]);
  const t = messages.chat;
  await showTyping(chatId);
  const sent = await runAsApi(`telegram:${chatId}`, user, () => door.handleMessage(user, text, modelChoice()));
  if (!sent.ok || sent.data.bot.payload.author !== "bot") {
    await sendText(chatId, escapeHtml(t.failed));
    return;
  }
  const rendered = renderReply(sent.data.bot.payload.reply, t, (settings?.numberFormat ?? "id") as NumberFormat, sent.data.bot.id, intlLocales[hasLocale(user.locale) ? user.locale : defaultLocale]);
  await sendText(chatId, rendered.html, rendered.buttons);
}

async function handleTap(tap: Tap, door: ChatDoor) {
  await answerTap(tap.id);
  const chat = tap.message?.chat;
  const want = parseTap(tap.data);
  if (!chat || chat.type !== "private" || tap.from.id !== chat.id || !want) return;
  const user = await memberFor(chat.id);
  if (!user || !canAccess(user.role, "developer")) return;
  const [messages, settings] = await Promise.all([messagesFor(user.locale), findUserSettings(user.id)]);
  const t = messages.chat;
  let sent;
  if (want.kind === "undo") {
    sent = await runAsApi(`telegram:${chat.id}`, user, () => door.handleUndo(user, want.messageId));
  } else {
    // the button carries a position; the option's id is read from the stored question, never from the button
    const stored = (await door.readMessages(user.id)).find((m) => m.id === want.messageId);
    const reply = stored?.payload.author === "bot" ? stored.payload.reply : null;
    const option = reply?.kind === "ask" ? reply.options[want.index] : undefined;
    if (!option) {
      await sendText(chat.id, escapeHtml(t.stale));
      return;
    }
    sent = await runAsApi(`telegram:${chat.id}`, user, () => door.handlePick(user, { messageId: want.messageId, appId: option.appId }));
  }
  if (tap.message) await clearButtons(chat.id, tap.message.message_id);
  if (!sent.ok) {
    await sendText(chat.id, escapeHtml(sent.error.code === "CONFLICT" ? t.stale : t.failed));
    return;
  }
  const rendered = renderReply(sent.data.bot.payload.author === "bot" ? sent.data.bot.payload.reply : { kind: "unknown" }, t, (settings?.numberFormat ?? "id") as NumberFormat, sent.data.bot.id, intlLocales[hasLocale(user.locale) ? user.locale : defaultLocale]);
  await sendText(chat.id, rendered.html, rendered.buttons);
}

/** Runs the handler after the response, so Telegram gets its answer at once. */
export function handleAfterResponse(raw: unknown, door: ChatDoor) {
  after(() => handleUpdate(raw, door));
}
