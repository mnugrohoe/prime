import type { BotReply } from "@/features/assistant/client";
import type { ChatMessage } from "./chat.store";

// Which question the bot is still waiting on. Pure.

const OPEN_MS = 10 * 60_000;
type Ask = Extract<BotReply, { kind: "ask" }>;

/**
 * The newest question not yet closed by a save, an undo or a cancel, asked within ten minutes. Other lines may
 * come between ("saldo"), but a question about an amount or a day holds only while it is the last reply: a later
 * line with a number in it is its own.
 */
export function openQuestion(messages: ChatMessage[], now = Date.now()): Ask | null {
  let last = true;
  for (const m of messages.slice(-10).reverse()) {
    if (m.payload.author !== "bot") continue;
    const { reply } = m.payload;
    if (reply.kind === "saved" || reply.kind === "savedMany" || reply.kind === "undone" || reply.kind === "revised" || reply.kind === "confirmDelete") return null;
    if (reply.kind === "error" && reply.code === "dropped") return null;
    if (reply.kind === "ask") return now - Date.parse(m.at) < OPEN_MS && (last || (reply.field !== "amount" && reply.field !== "date")) ? reply : null;
    last = false;
  }
  return null;
}
