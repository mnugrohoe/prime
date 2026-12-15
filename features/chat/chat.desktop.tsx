import { ChatPanel } from "./chat-panel";
import type { ChatData } from "./chat.data";

// Desktop: a centred column, so a line of chat stays readable on a wide screen.
export function ChatDesktop({ data }: { data: ChatData }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 pt-4 pb-8">
      <ChatPanel initial={data.messages} text={data.text} format={data.format} className="h-[calc(100dvh-8rem)]" />
    </div>
  );
}
