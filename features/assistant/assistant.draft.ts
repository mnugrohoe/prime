import type { EntryLinks } from "./assistant.links";
import type { Named, Reading, Route } from "./assistant.reader";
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
  /** Set for money moving between two own accounts: `account` is the source, and there is no category. */
  transfer?: { to: Named | null };
  /** The small number typed for the amount; the question offers it in thousands first. */
  small?: number;
  /** The amount to offer when it is asked: what the bill costs. */
  offer?: number;
  /** The bill, debt and label the entry belongs to. */
  links?: EntryLinks;
}

export type DraftField = "amount" | "date" | "account" | "category" | "toAccount";

export function draftFrom(reading: Reading): Draft {
  return {
    amount: reading.amount.kind === "one" ? reading.amount.value : null,
    date: reading.date.kind === "one" ? reading.date.value : null,
    account: reading.account.kind === "one" ? reading.account.value : null,
    category: reading.category.kind === "one" ? reading.category.value : null,
    description: reading.description,
    ...(reading.small === undefined ? {} : { small: reading.small }),
  };
}

/** The first thing still missing, asked in the order a person would: the account and category can be tapped, the rest typed. */
export function nextGap(draft: Draft): DraftField | null {
  if (!draft.account) return "account";
  if (draft.transfer) {
    if (!draft.transfer.to) return "toAccount";
  } else if (!draft.category) return "category";
  if (draft.amount === null) return "amount";
  if (draft.date === null) return "date";
  return null;
}

export function withChoice(draft: Draft, field: "account" | "category" | "toAccount" | "amount", option: Named): Draft {
  if (field === "amount") return { ...draft, amount: Number(option.appId) };
  if (field === "toAccount") return { ...draft, transfer: { to: option } };
  return { ...draft, [field]: option };
}

/** What a typed message does to the question the bot is waiting on. */
export type Answered =
  | { kind: "fill"; draft: Draft }
  /** The text names more than one: the question is asked again with just those. */
  | { kind: "again"; field: DraftField; draft: Draft; options: Named[] };

/**
 * The member typed a message while the bot waits for an account, a category, an amount or a day. When the text
 * answers it, the answer fills the draft (and any other gap the text happens to fill); two readings ask again with
 * those two; anything else is a new message and gets `null`. Never a guess: a tool question ("saldo"), a to-do,
 * or a text with its own amount (when the amount is not what is asked) starts something new.
 */
export function answerAsk(pending: { field: DraftField; draft: Draft }, reading: Reading, route: Route | null): Answered | null {
  const { field, draft } = pending;
  if (route && route.kind === "tool") return null;
  if (field !== "amount" && reading.amount.kind !== "none") return null;
  const next: Draft = { ...draft };
  const merge = () => {
    if (next.account === null && reading.account.kind === "one") next.account = reading.account.value;
    if (next.category === null && reading.category.kind === "one") next.category = reading.category.value;
    if (next.amount === null && reading.amount.kind === "one") next.amount = reading.amount.value;
    if (next.date === null && !reading.dateAssumed && reading.date.kind === "one") next.date = reading.date.value;
  };
  if (field === "toAccount") {
    const slot = reading.account;
    if (slot.kind === "many") return { kind: "again", field, draft, options: slot.values };
    if (slot.kind !== "one" || slot.value.appId === draft.account?.appId) return null;
    next.transfer = { to: slot.value };
    return { kind: "fill", draft: next };
  }
  if (field === "account" || field === "category") {
    const slot = reading[field];
    if (slot.kind === "many") return { kind: "again", field, draft, options: slot.values };
    if (slot.kind !== "one") return null;
    next[field] = slot.value;
    merge();
    return { kind: "fill", draft: next };
  }
  if (field === "amount") {
    if (reading.amount.kind !== "one") return null;
    next.amount = reading.amount.value;
    merge();
    return { kind: "fill", draft: next };
  }
  // a day: it has to be said, an assumed today is not an answer
  if (reading.dateAssumed || reading.date.kind !== "one") return null;
  next.date = reading.date.value;
  merge();
  return { kind: "fill", draft: next };
}

export type BotReply =
  | { kind: "answer"; tool: AssistantToolName; data: Record<string, unknown> }
  // several questions in one message ("saldo dan tagihan"), each answered by its tool, in the order asked
  | { kind: "answers"; items: { tool: AssistantToolName; data: Record<string, unknown> }[] }
  | { kind: "saved"; appId: string; amount: number; currency: string; date: string; account: string; category: string; description: string; links?: EntryLinks }
  // several items saved at once; one Undo takes them all back
  | { kind: "savedMany"; items: { appId: string; amount: number; currency: string; date: string; account: string; category: string; description: string }[] }
  | { kind: "todoSaved"; appId: string; title: string; assignee: string; dueDate: string | null }
  // `done` and `rest`: the other items of a message that listed several; the question is about `draft`
  | { kind: "ask"; field: DraftField; draft: Draft; options: Named[]; done?: Draft[]; rest?: Draft[] }
  | { kind: "undone"; appId: string; appIds?: string[] }
  // "hapus kopi": nothing is deleted until the member says yes or taps Delete (owner 2026-12-18, UX-A8)
  | { kind: "confirmDelete"; appId: string; amount: number; currency: string; date: string; account: string; category: string; description: string }
  // a written answer in Markdown (tables, lists, code); the model door (C2) fills it, the screen draws it (features/chat/chat-markdown.tsx)
  | { kind: "text"; markdown: string }
  // the member fixed the category or the account of a saved transaction from its chips (the chat keeps this as feedback)
  | { kind: "corrected"; appId: string; field: "account" | "category"; name: string }
  // a saved entry tied to a bill, a debt or a label; no names when its links were taken off
  | { kind: "linked"; appId: string; names: string }
  | { kind: "smalltalk"; topic: "hello" | "thanks" | "help" }
  // a saved entry changed from the chat: the row before and after
  | { kind: "revised"; appId: string; before: EntryState; after: EntryState }
  | { kind: "unknown" }
  | { kind: "error"; code: string };

/** A transaction as the chat shows it around a change. */
export interface EntryState {
  date: string;
  amount: number;
  currency: string;
  accountAppId: string;
  account: string;
  categoryAppId: string;
  category: string;
  description: string;
}

/** The ids of the transactions a conversation has undone, so a saved reply can show its Undo spent. */
export function undoneIds(replies: BotReply[]): Set<string> {
  return new Set(replies.flatMap((r) => (r.kind === "undone" ? [r.appId, ...(r.appIds ?? [])] : [])));
}

/** What is true now of a saved entry, where it differs from its reply. `links`: the names it is linked to, empty for none. */
export interface SavedChange {
  account?: string;
  category?: string;
  links?: string;
}

/** What the member changed on saved transactions from their chips: the newest name per field, so a saved reply shows what is true now. */
export function savedChanges(replies: BotReply[]): Map<string, SavedChange> {
  const changes = new Map<string, SavedChange>();
  for (const reply of replies) {
    if (reply.kind === "revised") changes.set(reply.appId, { ...changes.get(reply.appId), account: reply.after.account, category: reply.after.category });
    if (reply.kind === "linked") changes.set(reply.appId, { ...changes.get(reply.appId), links: reply.names });
    if (reply.kind === "corrected") changes.set(reply.appId, { ...changes.get(reply.appId), [reply.field]: reply.name });
  }
  return changes;
}

/** The other items of a message that listed several, kept with the question about one of them. */
export interface Pending {
  field: DraftField;
  draft: Draft;
  done?: Draft[];
  rest?: Draft[];
}

/** An account or a day answered once holds for every item still waiting for it. Category and amount are each item's own. */
export function shareAnswer(field: DraftField, draft: Draft, rest: Draft[]): Draft[] {
  if (field !== "account" && field !== "date") return rest;
  return rest.map((item) => (item[field] === null ? { ...item, [field]: draft[field] } : item));
}
