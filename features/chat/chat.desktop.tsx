import { ChatPanel } from "./chat-panel";
import type { ChatData } from "./chat.data";

// Desktop: full screen under the top bar (--top-bar, set by the app frame). The log spans the whole width,
// its text sits in a centred column so a line stays readable.
export function ChatDesktop({ data }: { data: ChatData }) {
  return <ChatPanel initial={data.messages} text={data.text} format={data.format} timeZone={data.timeZone} intlLocale={data.intlLocale} today={data.today} reviewHref={data.reviewHref} canExport={data.canExport} choices={data.choices} models={data.models} model={data.model} telegram={data.telegram} className="h-[calc(100dvh-var(--top-bar))]" />;
}
