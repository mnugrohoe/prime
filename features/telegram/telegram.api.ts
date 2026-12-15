import "server-only";
import type { Button } from "./telegram.rules";

// The few Telegram Bot API calls this door makes, over plain HTTPS. The bot token is a server env var and is part of
// every URL here, so a failure never logs or returns the URL: it says only that the call failed.

const token = () => process.env.TELEGRAM_BOT_TOKEN;

/** The door is on only with both a token and a webhook secret. */
export const telegramReady = () => Boolean(token() && process.env.TELEGRAM_WEBHOOK_SECRET);

async function call(method: string, body: Record<string, unknown>): Promise<boolean> {
  const key = token();
  if (!key) return false;
  try {
    const response = await fetch(`https://api.telegram.org/bot${key}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Telegram's limit for one message is 4096 characters. */
const MAX = 4000;

export function sendText(chatId: number, html: string, buttons: Button[][] = []): Promise<boolean> {
  return call("sendMessage", {
    chat_id: chatId,
    text: html.length > MAX ? `${html.slice(0, MAX)}…` : html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons.length > 0 ? { reply_markup: { inline_keyboard: buttons.map((row) => row.map((b) => ({ text: b.text, callback_data: b.data }))) } } : {}),
  });
}

/** The "typing…" line while a reply is worked out (the Telegram form of the chat's progress labels). */
export const showTyping = (chatId: number) => call("sendChatAction", { chat_id: chatId, action: "typing" });

export const answerTap = (callbackId: string) => call("answerCallbackQuery", { callback_query_id: callbackId });

/** Takes the buttons off a message once they were used, so a second tap cannot repeat the action. */
export const clearButtons = (chatId: number, messageId: number) => call("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
