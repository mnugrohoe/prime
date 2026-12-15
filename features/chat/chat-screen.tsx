import type { Metadata } from "next";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireAccess } from "@/features/auth";
import { ChatDesktop } from "./chat.desktop";
import { loadChat } from "./chat.data";
import { ChatPhone } from "./chat.phone";

// The assistant chat (C5), a beta for Developers: one conversation with the bot (docs/08-IMPLEMENTATION.md §6b).

export async function generateMetadata(): Promise<Metadata> {
  await requireAccess("developer");
  const { chat } = await getMessages();
  return { title: chat.title };
}

export async function ChatScreen() {
  const data = await loadChat();
  return (await getDevice()) === "phone" ? <ChatPhone data={data} /> : <ChatDesktop data={data} />;
}
