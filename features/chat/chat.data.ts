import "server-only";
import { getMessages } from "@/lib/i18n/dictionaries";
import type { NumberFormat } from "@/lib/money";
import { requireAccess } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { readMessages, type ChatMessage } from "./chat.store";

export interface ChatData {
  messages: ChatMessage[];
  text: Awaited<ReturnType<typeof getMessages>>["chat"];
  format: NumberFormat;
}

/** The chat's data for either layout. Developers only while it is a beta (owner 2026-12-15). */
export async function loadChat(): Promise<ChatData> {
  const user = await requireAccess("developer");
  const [messages, texts, settings] = await Promise.all([readMessages(user.id), getMessages(), findUserSettings(user.id)]);
  return { messages, text: texts.chat, format: (settings?.numberFormat ?? "id") as NumberFormat };
}
