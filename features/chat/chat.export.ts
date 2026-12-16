import "server-only";
import { getCurrentUser } from "@/features/auth";
import { canAccess } from "@/lib/roles";
import { recordLog } from "@/lib/app-log";
import { readMessages } from "./chat.store";
import { toJson, toMarkdown } from "./chat.export.rules";

// GET /api/chat/export: the signed-in member's own chat as a file (Admins and Developers). The proxy skips
// /api, so the session is checked here. Messages are opened on the server and leave only in this answer, never cached.
export async function exportChat(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  // Admins and Developers only (owner 2026-12-16)
  if (!canAccess(user.role, "admin")) return new Response(null, { status: 403 });
  const json = new URL(request.url).searchParams.get("format") === "json";
  let body: string;
  try {
    const messages = await readMessages(user.id, 5000, new Date(0));
    body = json ? toJson(messages) : toMarkdown(messages, user.timezone, user.name);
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
