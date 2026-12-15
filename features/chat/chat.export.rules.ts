import type { ChatMessage } from "./chat.store";

// The chat as a file a member can keep (Markdown, or the stored replies as JSON). Pure: the rows come in, text goes out.

const stamp = (iso: string, timeZone: string) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
};

export function toMarkdown(messages: ChatMessage[], timeZone: string, who: string): string {
  const lines = [`# Prime assistant chat`, "", `${messages.length} messages, exported for ${who}.`, ""];
  for (const m of messages) {
    const when = stamp(m.at, timeZone);
    if (m.payload.author === "member") {
      lines.push(`**${who}** · ${when}`, "", m.payload.text, "");
    } else {
      const reply = m.payload.reply;
      lines.push(`**Assistant** · ${when}`, "", reply.kind === "text" ? reply.markdown : "```json\n" + JSON.stringify(reply, null, 2) + "\n```", "");
    }
  }
  return lines.join("\n");
}

export const toJson = (messages: ChatMessage[]) => JSON.stringify(messages, null, 2);
