import "server-only";
import { createHash, randomInt } from "node:crypto";
import { recordLog } from "@/lib/app-log";
import { prisma } from "@/lib/prisma";
import { withAppAccessLock, withLiveSession } from "@/lib/sessions";
import { BAD_CODE_WINDOW_MS, mayTryLinkCode } from "./telegram.rules";

// Which Telegram chat belongs to which member (migration 0011). A code is shown once in the app, kept only as a hash,
// and works once within ten minutes. In a private chat the chat id is the Telegram user id, so linking by chat is linking the person.
// Making a code and using one hold the member's app-access lock, the one "Sign out everywhere" takes to drop the link and its
// codes, so a code or link made by a request that was running then does not outlive it (Cloudflare audit C2).

const CODE_LIFE_MS = 10 * 60_000;
// no 0, O, 1, I or L: a code is read off a screen and typed
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const hash = (code: string) => createHash("sha256").update(code.trim().toUpperCase()).digest("hex");

/** A new code for the member, made only while the session `sid` is live; an older unused one stops working. Null when the session ended. */
export async function newLinkCode(userId: string, sid: string | undefined): Promise<string | null> {
  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const made = await withLiveSession(userId, sid, async (tx) => {
    await tx.telegram_link_codes.deleteMany({ where: { user_id: userId } });
    return tx.telegram_link_codes.create({ data: { code_hash: hash(code), user_id: userId, expires_at: new Date(Date.now() + CODE_LIFE_MS) } });
  });
  return made ? code : null;
}

/** Uses a code once: links the chat to its member, replacing the member's older chat and the chat's older member. Null for a wrong or old code. */
export async function consumeLinkCode(code: string, chatId: number): Promise<string | null> {
  const codeHash = hash(code);
  const row = await prisma().telegram_link_codes.findFirst({ where: { code_hash: codeHash, expires_at: { gt: new Date() } } });
  if (!row) return null;
  return withAppAccessLock(row.user_id, async (tx) => {
    // the delete is the lock: only one request can use the code; one that a revoke dropped meanwhile is gone
    const used = await tx.telegram_link_codes.deleteMany({ where: { code_hash: codeHash, expires_at: { gt: new Date() } } });
    if (used.count !== 1) return null;
    await tx.telegram_links.deleteMany({ where: { OR: [{ user_id: row.user_id }, { chat_id: BigInt(chatId) }] } });
    await tx.telegram_links.create({ data: { user_id: row.user_id, chat_id: BigInt(chatId) } });
    return row.user_id;
  });
}

// A wrong code is written to the server log as a warning, so the count holds across server instances; the chat id is kept only as a hash.
const BAD_CODE_CONTEXT = "telegram.badcode";
const chatTag = (chatId: number) => `chat ${createHash("sha256").update(String(chatId)).digest("hex").slice(0, 16)}`;

/** Whether the chat may try a /start code now: not after a few wrong codes from it, or many from every chat, in ten minutes. */
export async function mayTryCode(chatId: number): Promise<boolean> {
  const since = new Date(Date.now() - BAD_CODE_WINDOW_MS);
  const [fromChat, fromAll] = await Promise.all([
    prisma().app_logs.count({ where: { context: BAD_CODE_CONTEXT, message: chatTag(chatId), created_at: { gte: since } } }),
    prisma().app_logs.count({ where: { context: BAD_CODE_CONTEXT, created_at: { gte: since } } }),
  ]);
  return mayTryLinkCode(fromChat, fromAll);
}

export async function recordBadCode(chatId: number): Promise<void> {
  await recordLog(BAD_CODE_CONTEXT, chatTag(chatId), "warn");
}

export async function linkedUserId(chatId: number): Promise<string | null> {
  const link = await prisma().telegram_links.findUnique({ where: { chat_id: BigInt(chatId) } });
  return link?.user_id ?? null;
}

export async function isLinked(userId: string): Promise<boolean> {
  return (await prisma().telegram_links.count({ where: { user_id: userId } })) > 0;
}

export async function unlinkChat(chatId: number): Promise<void> {
  await prisma().telegram_links.deleteMany({ where: { chat_id: BigInt(chatId) } });
}

/** Unlinks the member's chat and drops a code not used yet, so an older code cannot link it again. */
export async function unlinkUser(userId: string): Promise<void> {
  await withAppAccessLock(userId, async (tx) => {
    await tx.telegram_links.deleteMany({ where: { user_id: userId } });
    await tx.telegram_link_codes.deleteMany({ where: { user_id: userId } });
  });
}

/** True when this update id was handled before (Telegram sends it again when it thinks the first try failed). */
export async function alreadySeen(updateId: number): Promise<boolean> {
  try {
    await prisma().telegram_updates.create({ data: { update_id: BigInt(updateId) } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return true;
    throw error;
  }
  // old ids are never asked about again
  if (updateId % 50 === 0) await prisma().telegram_updates.deleteMany({ where: { created_at: { lt: new Date(Date.now() - 2 * 86_400_000) } } });
  return false;
}
