import { timingSafeEqual } from "node:crypto";
import { handleAfterResponse, telegramReady } from "@/features/telegram";
import { handleMessage, handlePick, handleUndo, readMessages } from "@/features/chat/server";

// Telegram's webhook (C6, Q126). Telegram sends the secret it was given with setWebhook in a header; anything without
// it is refused. The answer is 200 at once and the work runs after the response: a reply that takes a few seconds
// would otherwise make Telegram send the same update again.

function sameSecret(sent: string | null): boolean {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (!sent || !secret) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!telegramReady()) return new Response("Not set up", { status: 503 });
  if (!sameSecret(request.headers.get("x-telegram-bot-api-secret-token"))) return new Response("Forbidden", { status: 403 });
  let update: unknown;
  try {
    update = await request.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  handleAfterResponse(update, { handleMessage, handlePick, handleUndo, readMessages });
  return new Response("ok");
}
