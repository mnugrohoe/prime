"use server";

import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { requireAccess } from "@/features/auth";
import { readSessionCookie } from "@/lib/session";
import { telegramReady } from "./telegram.api";
import { newLinkCode, unlinkUser } from "./telegram.store";

// The app's side of linking Telegram (Developers only while the chat is a beta): a one-time code to send to the bot, and unlinking.

export async function linkTelegram(): Promise<ActionResult<{ code: string }>> {
  const user = await requireAccess("developer");
  if (!telegramReady()) return fail("NOT_FOUND", "Telegram is not set up on this server");
  try {
    const code = await newLinkCode(user.id, (await readSessionCookie())?.sid);
    return code ? ok({ code }) : fail("UNAUTHENTICATED", "Session ended");
  } catch (error) {
    return storageFailed("telegram.link", error);
  }
}

export async function unlinkTelegram(): Promise<ActionResult<Record<string, never>>> {
  const user = await requireAccess("developer");
  try {
    await unlinkUser(user.id);
    return ok({});
  } catch (error) {
    return storageFailed("telegram.unlink", error);
  }
}
