import { ChatPanel } from "./chat-panel";
import type { ChatData } from "./chat.data";

// Phone: full screen. The frame keeps room for the notch and the tab bar (3.6875rem, the bar's 59px: the Assistant is a tab, so there is no
// back link above it); the chat takes the rest and only its log scrolls (DESIGN.md §5).
export function ChatPhone({ data }: { data: ChatData }) {
  return <ChatPanel initial={data.messages} text={data.text} format={data.format} timeZone={data.timeZone} intlLocale={data.intlLocale} today={data.today} reviewHref={data.reviewHref} canExport={data.canExport} choices={data.choices} models={data.models} model={data.model} telegram={data.telegram} className="h-[calc(100dvh-3.6875rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" />;
}
