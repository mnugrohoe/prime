import "server-only";
import { randomUUID } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import type { BotReply, Step } from "@/features/assistant";
import { openText, sealContext, sealText } from "./chat.crypto";
import { dayKey, startOfDay } from "./chat.days";

// A member's chat with the assistant, in Supabase only (docs/04-DATABASE.md, C4). Every function takes the
// signed-in member's id and reaches only that member's conversation. A message is sealed before it is
// stored, and a seal that does not open is dropped from the list, never shown as text.

/** What the chat keeps beside a bot reply: how sure the dictionary was (percent) and the model that read the message, if one did. */
export interface BotMeta {
  confidence?: number;
  /** How the score adds up, for the reply's dropdown. */
  steps?: Step[];
  /** How the message was typed, as classes (`CAT AMT ACC`); no word and no figure. */
  shape?: string;
  /** The read tools that ran, with what they were asked: the reply's "tools" dropdown. */
  tools?: { tool: string; input?: Record<string, unknown> }[];
  model?: string;
}

export type Payload = { author: "member"; text: string } | { author: "bot"; reply: BotReply; meta?: BotMeta };

export interface ChatMessage {
  id: string;
  at: string;
  payload: Payload;
}

const key = () => Buffer.from(serverEnv("chat").CHAT_ENCRYPTION_KEY, "base64");

/** The member's one conversation with the assistant, made on first use. */
export async function botConversationId(userId: string): Promise<string> {
  const db = prisma();
  const found = await db.chat_conversations.findFirst({ where: { user_id: userId, kind: "bot" }, select: { id: true } });
  if (found) return found.id;
  return (await db.chat_conversations.create({ data: { user_id: userId, kind: "bot" }, select: { id: true } })).id;
}

/** The latest messages, oldest first; with `from`, the first `limit` messages from that instant on. */
export async function readMessages(userId: string, limit = 60, from?: Date): Promise<ChatMessage[]> {
  const conversationId = await botConversationId(userId);
  const rows = from
    ? await prisma().chat_messages.findMany({ where: { conversation_id: conversationId, created_at: { gte: from } }, orderBy: { created_at: "asc" }, take: limit })
    : await prisma().chat_messages.findMany({ where: { conversation_id: conversationId }, orderBy: { created_at: "desc" }, take: limit });
  const k = key();
  const out: ChatMessage[] = [];
  for (const row of from ? rows : rows.reverse()) {
    const json = openText(k, sealContext(conversationId, row.id), row.payload);
    if (json === null) continue;
    try {
      out.push({ id: row.id, at: row.created_at.toISOString(), payload: JSON.parse(json) as Payload });
    } catch {
      // a text that opened but is not ours: left out
    }
  }
  return out;
}

export async function appendMessage(userId: string, payload: Payload): Promise<ChatMessage> {
  const conversationId = await botConversationId(userId);
  const id = randomUUID();
  const sealed = sealText(key(), sealContext(conversationId, id), JSON.stringify(payload));
  const db = prisma();
  const row = await db.chat_messages.create({ data: { id, conversation_id: conversationId, author: payload.author, payload: sealed } });
  await db.chat_conversations.update({ where: { id: conversationId }, data: { updated_at: new Date() } });
  return { id, at: row.created_at.toISOString(), payload };
}

/** The days of one month (`yyyy-MM`) on which the member has chat, in their time zone. Counts rows only: nothing is opened. */
export async function chatDaysOfMonth(userId: string, month: string, timeZone: string): Promise<string[]> {
  const conversationId = await botConversationId(userId);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const rows = await prisma().chat_messages.findMany({
    where: { conversation_id: conversationId, created_at: { gte: startOfDay(`${month}-01`, timeZone), lt: startOfDay(`${next}-01`, timeZone) } },
    select: { created_at: true },
  });
  return [...new Set(rows.map((r) => dayKey(r.created_at, timeZone)))].sort();
}
