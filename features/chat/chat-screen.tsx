import type { Metadata } from "next";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireAccess } from "@/features/auth";
import { ChatDesktop } from "./chat.desktop";
import { loadChat } from "./chat.data";
import { ChatPhone } from "./chat.phone";
import { ChatThread } from "./chat-thread";

// The assistant chat (C5), a beta for Developers: one conversation with the bot (docs/08-IMPLEMENTATION.md §6b).

export async function generateMetadata(): Promise<Metadata> {
  await requireAccess("member");
  const { chat } = await getMessages();
  return { title: chat.title };
}

export async function ChatScreen() {
  const data = await loadChat();
  return (await getDevice()) === "phone" ? <ChatPhone data={data} /> : <ChatDesktop data={data} />;
}

/** The chat on assistant-ui's primitives, at /chat/preview beside the one in use (docs/13-INTEGRATIONS.md §9b). */
export async function ChatPreviewScreen() {
  const [data, device] = await Promise.all([loadChat(), getDevice()]);
  const phone = device === "phone";
  return (
    <ChatThread
      initial={data.messages}
      text={data.text}
      format={data.format}
      timeZone={data.timeZone}
      intlLocale={data.intlLocale}
      reviewHref={data.reviewHref}
      canExport={data.canExport}
      choices={data.choices}
      models={data.models}
      model={data.model}
      telegram={data.telegram}
      className={phone ? "-mb-2 h-[calc(100dvh-4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" : "h-[calc(100dvh-var(--top-bar))]"}
    />
  );
}
