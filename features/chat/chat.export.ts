import "server-only";
import { getCurrentUser } from "@/features/auth";
import { canAccess } from "@/lib/roles";
import { recordLog } from "@/lib/app-log";
import { roomNumbers } from "./chat.mask";
import { listRooms } from "./chat.rooms";
import { readMessages } from "./chat.store";
import { toJson, toMarkdown } from "./chat.export.rules";

// GET /api/chat/export: the signed-in member's own chat as a file (Admins and Developers). With `?member=<id>`
// a Developer gets another member's chat with every number masked. The proxy skips /api, so the session is
// checked here. Messages are opened on the server and leave only in this answer, never cached.
export async function exportChat(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  // Admins and Developers only (owner 2026-12-16)
  if (!canAccess(user.role, "admin")) return new Response(null, { status: 403 });
  const query = new URL(request.url).searchParams;
  const json = query.get("format") === "json";
  const member = query.get("member");
  const other = member !== null && member !== user.id;
  if (other && !canAccess(user.role, "developer")) return new Response(null, { status: 403 });
  let body: string;
  try {
    // only a room that exists: reading would otherwise make one for any id
    const room = other ? (await listRooms()).find((r) => r.userId === member) : null;
    if (other && !room) return new Response(null, { status: 404 });
    const messages = await readMessages(room?.userId ?? user.id, 5000, new Date(0));
    const shown = room ? roomNumbers(messages) : messages;
    body = json ? toJson(shown) : toMarkdown(shown, user.timezone, room?.name ?? user.name);
  } catch (error) {
    // the button shows a toast for any failed answer; the log keeps why (never the messages)
    await recordLog("chat.export", error instanceof Error ? `${error.name}: ${error.message}` : String(error), "error");
    return new Response(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  const day = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": json ? "application/json; charset=utf-8" : "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="prime-chat-${day}.${json ? "json" : "md"}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
