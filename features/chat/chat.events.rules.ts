import type { BotReply } from "@/features/assistant/client";

// What the chat's review keeps about a reply (C7b, Q123): its kind and one short detail, never the text or an
// amount. Pure, so the rules are easy to test.

export type EventKind = "answer" | "saved" | "todo" | "ask" | "unknown" | "error" | "undone" | "corrected" | "repeat";

export interface ReplyEvent {
  kind: EventKind;
  /** The tool, the missing field, the error code or the corrected field. */
  detail: string | null;
  /** The transaction a save, an undo or a correction is about. An id, not a value. */
  transactionAppId: string | null;
}

export function replyEvent(reply: BotReply): ReplyEvent {
  switch (reply.kind) {
    case "answer":
      return { kind: "answer", detail: reply.tool, transactionAppId: null };
    case "savedMany":
      return { kind: "saved", detail: "many", transactionAppId: reply.items[0]?.appId ?? null };
    case "answers":
      return { kind: "answer", detail: "multi", transactionAppId: null };
    case "text":
      return { kind: "answer", detail: "text", transactionAppId: null };
    case "saved":
      return { kind: "saved", detail: null, transactionAppId: reply.appId };
    case "todoSaved":
      return { kind: "todo", detail: null, transactionAppId: null };
    case "ask":
      return { kind: "ask", detail: reply.field, transactionAppId: null };
    case "undone":
      return { kind: "undone", detail: null, transactionAppId: reply.appId };
    case "confirmDelete":
      return { kind: "ask", detail: "delete", transactionAppId: reply.appId };
    case "corrected":
      return { kind: "corrected", detail: reply.field, transactionAppId: reply.appId };
    case "linked":
      return { kind: "corrected", detail: "link", transactionAppId: reply.appId };
    case "revised":
      return { kind: "corrected", detail: "revised", transactionAppId: reply.appId };
    case "smalltalk":
      return { kind: "answer", detail: "smalltalk", transactionAppId: null };
    case "unknown":
      return { kind: "unknown", detail: null, transactionAppId: null };
    case "error":
      return { kind: "error", detail: reply.code.slice(0, 40), transactionAppId: null };
  }
}

/** One event per transaction a reply saved or undid, so the review's join on each transaction stays right. */
export function replyEvents(reply: BotReply): ReplyEvent[] {
  if (reply.kind === "savedMany") return reply.items.map((item) => ({ kind: "saved", detail: "many", transactionAppId: item.appId }));
  if (reply.kind === "undone" && reply.appIds && reply.appIds.length > 1) return reply.appIds.map((id) => ({ kind: "undone", detail: "many", transactionAppId: id }));
  return [replyEvent(reply)];
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** The same message sent again within a minute: the member is rephrasing because the first try did not work. */
export function isRepeat(previous: { text: string; at: string } | undefined, text: string, now: number): boolean {
  return !!previous && normalize(previous.text) === normalize(text) && now - Date.parse(previous.at) <= 60_000;
}

/** Failed model calls in a row, within `PAUSE_MS`, before the model is skipped. */
export const PAUSE_AFTER = 3;
export const PAUSE_MS = 5 * 60_000;

/** `outcomes` are the member's latest calls inside the window, newest first. */
export function shouldPause(outcomes: string[]): boolean {
  return outcomes.length >= PAUSE_AFTER && outcomes.slice(0, PAUSE_AFTER).every((o) => o === "error" || o === "timeout");
}
