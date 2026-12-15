import type { Named, Reading } from "./assistant.reader";
import type { AssistantToolName } from "./assistant.tools";

// What the assistant answers (C3, Q115): a structured reply, never finished sentences, so the words are
// written on screen in the member's language, and Telegram can word the same reply its own way. Pure.

/** A transaction being filled in: what the dictionary read, and what a tap on an option adds. */
export interface Draft {
  amount: number | null;
  /** `yyyy-MM-dd`; null when the message named two days or an impossible one. */
  date: string | null;
  account: Named | null;
  category: Named | null;
  description: string;
}

export type DraftField = "amount" | "date" | "account" | "category";

export function draftFrom(reading: Reading): Draft {
  return {
    amount: reading.amount.kind === "one" ? reading.amount.value : null,
    date: reading.date.kind === "one" ? reading.date.value : null,
    account: reading.account.kind === "one" ? reading.account.value : null,
    category: reading.category.kind === "one" ? reading.category.value : null,
    description: reading.description,
  };
}

/** The first thing still missing, asked in the order a person would: the account and category can be tapped, the rest typed. */
export function nextGap(draft: Draft): DraftField | null {
  if (!draft.account) return "account";
  if (!draft.category) return "category";
  if (draft.amount === null) return "amount";
  if (draft.date === null) return "date";
  return null;
}

export function withChoice(draft: Draft, field: "account" | "category", option: Named): Draft {
  return { ...draft, [field]: option };
}

export type BotReply =
  | { kind: "answer"; tool: AssistantToolName; data: Record<string, unknown> }
  | { kind: "saved"; appId: string; amount: number; currency: string; date: string; account: string; category: string; description: string }
  | { kind: "todoSaved"; appId: string; title: string; assignee: string; dueDate: string | null }
  | { kind: "ask"; field: DraftField; draft: Draft; options: Named[] }
  | { kind: "undone"; appId: string }
  // a written answer in Markdown (tables, lists, code); the model door (C2) fills it, the screen draws it (features/chat/chat-markdown.tsx)
  | { kind: "text"; markdown: string }
  // the member fixed the category or the account of a saved transaction from its chips (the chat keeps this as feedback)
  | { kind: "corrected"; appId: string; field: "account" | "category"; name: string }
  | { kind: "unknown" }
  | { kind: "error"; code: string };

/** The ids of the transactions a conversation has undone, so a saved reply can show its Undo spent. */
export function undoneIds(replies: BotReply[]): Set<string> {
  return new Set(replies.flatMap((r) => (r.kind === "undone" ? [r.appId] : [])));
}

/** What the member changed on saved transactions from their chips: the newest name per field, so a saved reply shows what is true now. */
export function savedChanges(replies: BotReply[]): Map<string, { account?: string; category?: string }> {
  const changes = new Map<string, { account?: string; category?: string }>();
  for (const reply of replies) {
    if (reply.kind === "corrected") changes.set(reply.appId, { ...changes.get(reply.appId), [reply.field]: reply.name });
  }
  return changes;
}
