import { exportChat } from "@/features/chat/chat.export";

// A chat as a file (Markdown, or ?format=json): the member's own, or for a Developer a masked one (?member=).
export const GET = exportChat;
