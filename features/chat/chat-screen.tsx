import type { Metadata } from "next";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireAccess } from "@/features/auth";
import { ChatDesktop } from "./chat.desktop";
import { loadChat } from "./chat.data";
import { ChatPhone } from "./chat.phone";
import { ChatThread } from "./chat-thread";
import { loadRoom } from "./chat.room";

// The assistant chat (C5), a beta for Developers: one conversation with the bot (docs/08-IMPLEMENTATION.md §6b).

export async function generateMetadata(): Promise<Metadata> {
  await requireAccess("member");
  const { chat } = await getMessages();
  return { title: chat.title };
}

export async function ChatScreen() {
  const [data, device] = await Promise.all([loadChat(), getDevice()]);
  const phone = device === "phone";
  return (
    <ChatThread
      initial={data.messages}
      text={data.text}
      format={data.format}
      timeZone={data.timeZone}
      intlLocale={data.intlLocale}
      today={data.today}
      reviewHref={data.reviewHref}
      canExport={data.canExport}
      choices={data.choices}
      models={data.models}
      model={data.model}
      telegram={data.telegram}
      className={phone ? "-mb-6 h-[calc(100dvh-4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" : "h-[calc(100dvh-var(--top-bar))]"}
    />
  );
}

/** The chat as it was before assistant-ui, kept at /chat/legacy while the new one settles. */
export async function ChatLegacyScreen() {
  const data = await loadChat();
  return (await getDevice()) === "phone" ? <ChatPhone data={data} /> : <ChatDesktop data={data} />;
}

/** Another member's chat, read only, for a Developer: /chat/room/<member>. */
export async function ChatRoomScreen({ member }: { member: string }) {
  const [data, device] = await Promise.all([loadRoom(member), getDevice()]);
  const phone = device === "phone";
  return (
    <ChatThread
      initial={data.messages}
      text={data.text}
      format={data.format}
      timeZone={data.timeZone}
      intlLocale={data.intlLocale}
      today={data.today}
      reviewHref={null}
      canExport={false}
      choices={data.choices}
      models={[]}
      model={data.model}
      telegram={null}
      readOnly={{ who: data.who }}
      className={phone ? "-mb-6 h-[calc(100dvh-4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" : "h-[calc(100dvh-var(--top-bar))]"}
    />
  );
}
