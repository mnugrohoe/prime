import "server-only";
import { notFound } from "next/navigation";
import { requireAccess } from "@/features/auth";
import { roomNumbers } from "./chat.mask";
import { loadChat, type ChatData } from "./chat.data";
import { listRooms } from "./chat.rooms";
import { readMessages } from "./chat.store";

// Another member's chat, read only, for a Developer (owner 2026-12-18): the chat's own screen with no composer. Every number is
// masked as in the export (chat.mask.ts), so it shows what was typed and how the bot answered, never the amounts. Only a room
// that exists opens, and nothing is written.

export interface RoomData extends ChatData {
  who: string;
}

/** The latest messages of the room (a Developer's page, never cached). */
export async function loadRoom(member: string): Promise<RoomData> {
  await requireAccess("developer");
  const room = (await listRooms()).find((r) => r.userId === member);
  if (!room) notFound();
  const [base, messages] = await Promise.all([loadChat(), readMessages(room.userId, 200)]);
  return { ...base, messages: roomNumbers(messages), who: room.name, canExport: false, reviewHref: null, telegram: null };
}
