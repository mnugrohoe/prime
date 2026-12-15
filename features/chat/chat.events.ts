import "server-only";
import { recordLog } from "@/lib/app-log";
import { prisma } from "@/lib/prisma";
import type { BotReply } from "@/features/assistant";
import { replyEvents, type EventKind } from "./chat.events.rules";

// The write side of the chat review (C7b, Q123): rows with no text and no amounts. A failing write is logged
// and never fails the reply the member is waiting for.

export async function recordEvent(userId: string, messageId: string | null, reply: BotReply): Promise<void> {
  for (const event of replyEvents(reply)) await write(userId, messageId, event.kind, event.detail, event.transactionAppId);
}

export async function recordRepeat(userId: string, messageId: string | null): Promise<void> {
  await write(userId, messageId, "repeat", null, null);
}

async function write(userId: string, messageId: string | null, kind: EventKind, detail: string | null, transactionAppId: string | null) {
  try {
    await prisma().chat_events.create({ data: { user_id: userId, message_id: messageId, kind, detail, transaction_app_id: transactionAppId } });
  } catch (error) {
    await recordLog("chat.event", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "warn");
  }
}
