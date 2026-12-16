import "server-only";
import { prisma } from "@/lib/prisma";
import { requireAccess } from "@/features/auth";

// The chatrooms a Developer can export with numbers masked: whose, how long, and when last used. No message is opened.

export interface ChatRoom {
  userId: string;
  name: string;
  messages: number;
  lastAt: string;
}

export async function listRooms(): Promise<ChatRoom[]> {
  await requireAccess("developer");
  const rows = await prisma().chat_conversations.findMany({
    where: { kind: "bot" },
    orderBy: { updated_at: "desc" },
    select: { user_id: true, updated_at: true, users: { select: { display_name: true } }, _count: { select: { messages: true } } },
  });
  return rows.filter((r) => r._count.messages > 0).map((r) => ({ userId: r.user_id, name: r.users.display_name, messages: r._count.messages, lastAt: r.updated_at.toISOString() }));
}
