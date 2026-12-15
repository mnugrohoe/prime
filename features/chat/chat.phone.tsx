import { ChatPanel } from "./chat-panel";
import type { ChatData } from "./chat.data";

// Phone: the log fills the screen above the tab bar (DESIGN.md §5).
export function ChatPhone({ data }: { data: ChatData }) {
  return (
    <div className="p-4">
      <ChatPanel initial={data.messages} text={data.text} format={data.format} className="h-[calc(100dvh-10rem)]" />
    </div>
  );
}
