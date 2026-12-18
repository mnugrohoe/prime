import "server-only";
import { prisma } from "@/lib/prisma";
import { canRead } from "@/features/assistant";
import { requireAccess } from "@/features/auth";
import { getLocale } from "@/lib/i18n/dictionaries";
import { localizePath } from "@/lib/i18n/config";
import { listCategories } from "@/features/categories";
import { findTransactionRows } from "@/features/transactions";
import { listRooms, type ChatRoom } from "./chat.rooms";
import { readMessages } from "./chat.store";
import { fallbackLines, misses, review, type FallbackLine, type Review } from "./chat.review.rules";

// The chat review for a Developer (C7b, Q123): counts from `chat_events`, and the phrases the bot could not
// read, taken from the Developer's own chat when the page opens. Other chats are only listed here and exported
// with numbers masked (owner 2026-12-16); nothing new is stored.

const DAYS = 30;

export interface ReviewData {
  rooms: (ChatRoom & { href: string })[];
  numbers: Review;
  misses: { phrase: string; count: number }[];
  fallbacks: FallbackLine[];
  categories: { appId: string; name: string }[];
}

export async function loadReview(): Promise<ReviewData> {
  const user = await requireAccess("developer");
  const since = new Date(Date.now() - DAYS * 86_400_000);
  const rows = await prisma().chat_events.findMany({ where: { user_id: user.id, created_at: { gte: since } }, orderBy: { created_at: "asc" } });
  const events = rows.map((r) => ({ kind: r.kind, detail: r.detail, transactionAppId: r.transaction_app_id, at: r.created_at }));
  const saved = [...new Set(events.filter((e) => e.kind === "saved" && e.transactionAppId).map((e) => e.transactionAppId!))];
  const [rooms, current, messages, categories, fallbackRows, locale] = await Promise.all([
    listRooms(),
    findTransactionRows(saved),
    readMessages(user.id, 300),
    listCategories(),
    // a call still under way is not a fallback to review yet
    prisma().assistant_fallbacks.findMany({ where: { user_id: user.id, OR: [{ model: null }, { model: { not: "reserved" } }], created_at: { gte: since } } }),
    getLocale(),
  ]);
  const lines = messages.map((m) =>
    m.payload.author === "member" ? { author: "member" as const, text: m.payload.text } : { author: "bot" as const, unknown: m.payload.reply.kind === "unknown" },
  );
  // a phrase taught since (added as a keyword) is no longer a miss
  const missed = misses(lines);
  const readable = await canRead(user, missed.map((m) => m.phrase)).catch(() => missed.map(() => false));
  return {
    rooms: rooms.map((r) => ({ ...r, href: localizePath(locale, `/chat/room/${r.userId}`) })),
    numbers: review(events, current.map((t) => ({ appId: t.id, updatedAt: t.updated_at }))),
    misses: missed.filter((_, i) => !readable[i]),
    fallbacks: fallbackLines(fallbackRows.map((r) => ({ reason: r.reason, outcome: r.outcome, verdict: r.verdict, tokensIn: r.tokens_in, tokensOut: r.tokens_out }))),
    categories: categories.filter((c) => c.active).map((c) => ({ appId: c.appId, name: c.name })),
  };
}
