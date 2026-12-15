import "server-only";
import { createHash, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";

// Which Telegram chat belongs to which member (migration 0011). A code is shown once in the app, kept only as a hash,
// and works once within ten minutes. In a private chat the chat id is the Telegram user id, so linking by chat is linking the person.

const CODE_LIFE_MS = 10 * 60_000;
// no 0, O, 1, I or L: a code is read off a screen and typed
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const hash = (code: string) => createHash("sha256").update(code.trim().toUpperCase()).digest("hex");

/** A new code for the member; an older unused one stops working. */
export async function newLinkCode(userId: string): Promise<string> {
  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  await prisma().$transaction([
    prisma().telegram_link_codes.deleteMany({ where: { user_id: userId } }),
    prisma().telegram_link_codes.create({ data: { code_hash: hash(code), user_id: userId, expires_at: new Date(Date.now() + CODE_LIFE_MS) } }),
  ]);
  return code;
}

/** Uses a code once: links the chat to its member, replacing the member's older chat and the chat's older member. Null for a wrong or old code. */
export async function consumeLinkCode(code: string, chatId: number): Promise<string | null> {
  const codeHash = hash(code);
  const row = await prisma().telegram_link_codes.findFirst({ where: { code_hash: codeHash, expires_at: { gt: new Date() } } });
  if (!row) return null;
  // the delete is the lock: only one request can use the code
  const used = await prisma().telegram_link_codes.deleteMany({ where: { code_hash: codeHash } });
  if (used.count !== 1) return null;
  await prisma().$transaction([
    prisma().telegram_links.deleteMany({ where: { OR: [{ user_id: row.user_id }, { chat_id: BigInt(chatId) }] } }),
    prisma().telegram_links.create({ data: { user_id: row.user_id, chat_id: BigInt(chatId) } }),
  ]);
  return row.user_id;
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

export async function unlinkUser(userId: string): Promise<void> {
  await prisma().telegram_links.deleteMany({ where: { user_id: userId } });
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
