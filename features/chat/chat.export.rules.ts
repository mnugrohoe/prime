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

/** The file name the server gave (`Content-Disposition`), or the fallback. */
export function exportFileName(disposition: string | null, fallback: string): string {
  return disposition?.match(/filename="([^"]+)"/)?.[1] ?? fallback;
}

/** What the export button does with the server's answer: an error toast for a failed or empty one, else the file.
 * A phone that can share files gets the share sheet, because an installed app on an iPhone opens a download in a
 * preview that shows nothing and cannot save it; anything else downloads. */
export function exportStep(answer: { ok: boolean; size: number }, phone: boolean, canShareFiles: boolean): "error" | "share" | "download" {
  if (!answer.ok || answer.size === 0) return "error";
  return phone && canShareFiles ? "share" : "download";
}
