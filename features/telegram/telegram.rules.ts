import { z } from "zod";
import { linkNames, type BotReply } from "@/features/assistant/client";
import { cutAnswer } from "@/features/assistant/assistant.rules";
import { dayText } from "@/lib/dates";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";

// What the Telegram door says and understands (C6, Q126). Pure: no network, no database. A reply is written in
// Telegram's HTML subset (escaping `& < >` is the whole rule there), tables as a monospaced block, and the taps
// (an account or category, Undo) as inline buttons whose data fits Telegram's 64 bytes: a message id and an index.

type ChatText = Messages["chat"];

/** The parts of an update this door reads; anything else is ignored. */
export const updateSchema = z.object({
  update_id: z.number().int(),
  message: z
    .object({
      message_id: z.number().int(),
      text: z.string().max(4096).optional(),
      chat: z.object({ id: z.number().int(), type: z.string() }),
      from: z.object({ id: z.number().int(), is_bot: z.boolean().optional() }).optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      data: z.string().max(64).optional(),
      from: z.object({ id: z.number().int() }),
      message: z.object({ message_id: z.number().int(), chat: z.object({ id: z.number().int(), type: z.string() }) }).optional(),
    })
    .optional(),
});
export type TelegramUpdate = z.infer<typeof updateSchema>;

export type Tap = { kind: "pick"; messageId: string; index: number } | { kind: "undo"; messageId: string };

export const pickData = (messageId: string, index: number) => `p:${messageId}:${index}`;
export const undoData = (messageId: string) => `u:${messageId}`;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseTap(data: string | undefined): Tap | null {
  const parts = (data ?? "").split(":");
  if (parts[0] === "p" && parts.length === 3 && uuid.test(parts[1]!) && /^\d{1,2}$/.test(parts[2]!)) return { kind: "pick", messageId: parts[1]!, index: Number(parts[2]) };
  if (parts[0] === "u" && parts.length === 2 && uuid.test(parts[1]!)) return { kind: "undo", messageId: parts[1]! };
  return null;
}

/** `/start CODE` links the chat; `/start` alone, `/help`, `/stop` are commands. A code is 8 letters or digits. */
export function parseCommand(text: string): { command: "start" | "help" | "stop"; arg: string } | null {
  const match = /^\/(start|help|stop)(?:@\w+)?(?:\s+(\S+))?\s*$/i.exec(text.trim());
  return match ? { command: match[1]!.toLowerCase() as "start" | "help" | "stop", arg: match[2] ?? "" } : null;
}

export const escapeHtml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const fill = (template: string, values: Record<string, string | number>) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), template);

/** Rows as aligned monospaced text; the first column left, the others right. */
export function monoTable(head: string[], rows: string[][]): string {
  const all = [head, ...rows];
  const widths = head.map((_, c) => Math.max(...all.map((r) => [...(r[c] ?? "")].length)));
  const line = (r: string[]) => r.map((cell, c) => (c === 0 ? cell.padEnd(widths[c]!) : cell.padStart(widths[c]!))).join("  ").trimEnd();
  return `<pre>${escapeHtml([line(head), ...rows.map(line)].join("\n"))}</pre>`;
}

export interface Button {
  text: string;
  data: string;
}
export interface Rendered {
  html: string;
  /** Rows of buttons under the message, or none. */
  buttons: Button[][];
}

interface AnswerData {
  more?: number;
  totalIdr?: number;
  leftIdr?: number;
  accounts?: { name: string; currency: string; balance: number }[];
  categories?: { name: string; spentIdr?: number; leftIdr?: number }[];
  bills?: { name: string; amountIdr: number; due: string; overdue: boolean }[];
  account?: string;
  category?: string;
  period?: { from: string; to: string };
  entries?: { date: string; description: string; category: string; amount: number; currency: string }[];
  todos?: { title: string; assignee: string; dueDate: string | null; overdue: boolean }[];
}

function answerHtml(tool: string, raw: Record<string, unknown>, t: ChatText, format: NumberFormat, locale: string): string {
  const day = (iso: string) => dayText(iso, locale);
  // a stored answer keeps up to KEPT rows for the in-app chat; a Telegram message shows TOP and counts the rest
  const d = cutAnswer(raw) as AnswerData;
  const idr = (n: number) => formatMoney(n, "IDR", format);
  const cols = t.answer.cols;
  const span = d.period ? (d.period.from === d.period.to ? day(d.period.from) : `${day(d.period.from)} – ${day(d.period.to)}`) : "";
  const titled = (plain: string, current: string) => (span ? `${plain} ${span}` : current);
  const head = (title: string, total?: string) => `<b>${escapeHtml(title)}</b>${total ? ` · ${escapeHtml(total)}` : ""}`;
  const more = d.more ? `\n${escapeHtml(fill(t.answer.more, { count: d.more }))}` : "";
  const leftText = (n: number) => fill(n >= 0 ? t.answer.left : t.answer.over, { amount: idr(Math.abs(n)) });
  const body = (title: string, table: string, rows: number, total?: string) => (rows === 0 ? `${head(title)}\n${escapeHtml(t.answer.nothing)}` : `${head(title, total)}\n${table}${more}`);
  switch (tool) {
    case "get_balances": {
      const rows = (d.accounts ?? []).map((a) => [a.name, formatMoney(a.balance, a.currency as Currency, format)]);
      return body(t.answer.balances, monoTable([cols.account, cols.balance], rows), rows.length, fill(t.answer.total, { amount: idr(d.totalIdr ?? 0) }));
    }
    case "get_spending": {
      const rows = (d.categories ?? []).map((c) => [c.name, idr(c.spentIdr ?? 0)]);
      return body([titled(t.answer.spendingIn, t.answer.spending), d.category, d.account].filter(Boolean).join(" · "), monoTable([cols.category, cols.spent], rows), rows.length, fill(t.answer.total, { amount: idr(d.totalIdr ?? 0) }));
    }
    case "recent_transactions": {
      const rows = (d.entries ?? []).map((e) => [e.description || e.category, day(e.date), formatMoney(e.amount, e.currency as Currency, format)]);
      return body([t.answer.entries, span].filter(Boolean).join(" · "), monoTable([cols.entry, cols.date, cols.amount], rows), rows.length);
    }
    case "get_budget_left": {
      const rows = (d.categories ?? []).map((c) => [c.name, leftText(c.leftIdr ?? 0)]);
      return body([titled(t.answer.budgetIn, t.answer.budget), d.category].filter(Boolean).join(" · "), monoTable([cols.category, cols.left], rows), rows.length, leftText(d.leftIdr ?? 0));
    }
    case "get_bills_due": {
      const rows = (d.bills ?? []).map((b) => [b.name, b.overdue ? t.answer.overdue : day(b.due), idr(b.amountIdr)]);
      return body(t.answer.bills, monoTable([cols.bill, cols.due, cols.amount], rows), rows.length);
    }
    case "get_todos": {
      const rows = (d.todos ?? []).map((x) => [x.title, x.assignee, x.overdue ? t.answer.overdue : x.dueDate ? day(x.dueDate) : "–"]);
      return body(t.answer.todos, monoTable([cols.todo, cols.assignee, cols.due], rows), rows.length);
    }
    default:
      return escapeHtml(t.unknown);
  }
}

/** One bot reply as Telegram text and buttons. `messageId` is the stored bot message the buttons belong to. */
/** `locale` is the reader's Intl locale (intlLocales), for dates in words. */
export function renderReply(reply: BotReply, t: ChatText, format: NumberFormat, messageId: string, locale = "en-GB"): Rendered {
  const day = (iso: string) => dayText(iso, locale);
  const plain = (text: string): Rendered => ({ html: escapeHtml(text), buttons: [] });
  switch (reply.kind) {
    case "answer":
      return { html: answerHtml(reply.tool, reply.data, t, format, locale), buttons: [] };
    case "answers":
      return { html: reply.items.map((item) => answerHtml(item.tool, item.data, t, format, locale)).join("\n\n"), buttons: [] };
    case "saved":
      return {
        html: escapeHtml(fill(t.saved, { amount: formatMoney(reply.amount, reply.currency as Currency, format), category: reply.category, account: reply.account, date: day(reply.date) }) + (linkNames(reply.links) ? ` ${fill(t.linked, { names: linkNames(reply.links) })}` : "")),
        buttons: [[{ text: t.undo, data: undoData(messageId) }]],
      };
    case "savedMany": {
      const lines = reply.items.map((i) => `• ${escapeHtml(i.description || i.category)} · ${escapeHtml(formatMoney(i.amount, i.currency as Currency, format))} · ${escapeHtml(i.category)} · ${escapeHtml(i.account)}`);
      return { html: `${escapeHtml(fill(t.savedMany, { count: reply.items.length }))}\n${lines.join("\n")}`, buttons: [[{ text: t.undo, data: undoData(messageId) }]] };
    }
    case "todoSaved":
      return plain(fill(t.todoSaved, { assignee: reply.assignee, title: reply.title }));
    case "confirmDelete":
      return {
        html: escapeHtml(fill(t.confirmDelete, { item: reply.description || reply.category, amount: formatMoney(reply.amount, reply.currency as Currency, format), category: reply.category, account: reply.account })),
        buttons: [[{ text: t.deleteEntry, data: undoData(messageId) }]],
      };
    case "undone":
      return plain(t.undone);
    case "linked":
      return plain(reply.names ? fill(t.linked, { names: reply.names }) : t.unlinked);
    case "corrected":
      return plain(fill(t.corrected, { name: reply.name }));
    case "text":
      // Markdown has no Telegram form; the plain text is sent as it is
      return plain(reply.markdown);
    case "ask": {
      const about = (reply.done || reply.rest || reply.draft.links?.bill) && reply.draft.description ? `${escapeHtml(fill(t.askItem, { item: reply.draft.description }))}\n` : "";
      const buttons = reply.options.slice(0, 8).map((option, i) => [{ text: option.name, data: pickData(messageId, i) }]);
      return { html: `${about}${escapeHtml(t.ask[reply.field])}`, buttons };
    }
    case "revised": {
      const value = (e: typeof reply.after) => [day(e.date), e.account, e.category, formatMoney(e.amount, e.currency as Currency, format)];
      const [before, after] = [value(reply.before), value(reply.after)];
      const labels = [t.answer.cols.date, t.answer.cols.account, t.answer.cols.category, t.answer.cols.amount];
      return {
        html: `${escapeHtml(fill(t.revised.title, { item: reply.after.description || reply.after.category }))}\n${monoTable(["", t.revised.before, t.revised.after], labels.map((l, i) => [l, before[i]!, after[i]!]))}`,
        buttons: [[{ text: t.undo, data: undoData(messageId) }]],
      };
    }
    case "error":
      return plain((t.correction as Record<string, string>)[reply.code] ?? t.failed);
    case "smalltalk":
      return plain(t.smalltalk[reply.topic]);
    case "unknown":
      return plain(t.unknown);
    default:
      return plain(t.failed);
  }
}

/** Telegram's help text, the first thing a linked or unlinked chat can read. */
export const helpLines = {
  unlinked: "Open the chat in the Prime app, choose Link Telegram, then send me: /start CODE",
  linked: "Write “kopi 25rb cash”, “saldo”, “sisa budget”, “tagihan” or “todo: beli galon”. /stop unlinks this chat.",
  beta: "The assistant is a beta for Developers only.",
  linkedNow: "Linked. You can write to me now.",
  badCode: "That code is wrong or has expired. Get a new one in the app.",
  tooManyCodes: "Too many wrong codes. Wait ten minutes, then get a new code in the app.",
  stopped: "Unlinked. Nothing more will be read from this chat.",
  groups: "Write to me in a private chat.",
} as const;

/** Wrong /start codes are counted for ten minutes (Cloudflare audit F-06b550de63): a few per chat, and a bound on every chat together. */
export const BAD_CODE_WINDOW_MS = 10 * 60_000;
export const BAD_CODES_PER_CHAT = 5;
export const BAD_CODES_ALL_CHATS = 100;

/** Whether a chat may try another code, given the wrong codes in the window from this chat and from every chat. */
export function mayTryLinkCode(fromChat: number, fromAll: number): boolean {
  return fromChat < BAD_CODES_PER_CHAT && fromAll < BAD_CODES_ALL_CHATS;
}
