import type { CurrentUser } from "@/features/auth";
import type { BotReply } from "@/features/assistant/client";

// What the Telegram door needs from the chat, handed in by the route (app/api/telegram) so that this feature does not
// import the chat (the chat imports this one, for the linking button). The chat's own functions fit this shape.

interface StoredMessage {
  id: string;
  payload: { author: "member"; text: string } | { author: "bot"; reply: BotReply };
}
type Sent = { ok: true; data: { member?: StoredMessage; bot: StoredMessage } } | { ok: false; error: { code: string } };

export interface ChatDoor {
  handleMessage(user: CurrentUser, text: string, model?: string): Promise<Sent>;
  handlePick(user: CurrentUser, input: { messageId: string; appId: string }): Promise<Sent>;
  handleUndo(user: CurrentUser, messageId: string): Promise<Sent>;
  readMessages(userId: string): Promise<StoredMessage[]>;
}
