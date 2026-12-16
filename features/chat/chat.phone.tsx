import { ChatPanel } from "./chat-panel";
import type { ChatData } from "./chat.data";

// Phone: full screen. The frame keeps room for the notch and the tab bar (4rem, the bar's 64px: the Assistant is a tab, so there is no
// back link above it); the chat takes the rest and only its log scrolls (DESIGN.md §5). The shell pads pages by 4.5rem,
// 8px more than the bar, which -mb-2 takes back: the composer has its own space below.
export function ChatPhone({ data }: { data: ChatData }) {
  return <ChatPanel initial={data.messages} text={data.text} format={data.format} timeZone={data.timeZone} intlLocale={data.intlLocale} today={data.today} reviewHref={data.reviewHref} canExport={data.canExport} choices={data.choices} models={data.models} model={data.model} telegram={data.telegram} className="-mb-2 h-[calc(100dvh-4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" />;
}
