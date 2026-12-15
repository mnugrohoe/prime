import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireAccess } from "@/features/auth";
import { loadReview } from "./chat.review";
import { ChatReview } from "./chat-review";

// The chat review page (C7b), a beta for Developers: /chat/review.

export async function generateReviewMetadata(): Promise<Metadata> {
  await requireAccess("developer");
  const { chat } = await getMessages();
  return { title: chat.review.title };
}

export async function ChatReviewScreen() {
  const [data, messages] = await Promise.all([loadReview(), getMessages()]);
  return <ChatReview data={data} text={messages.chat} />;
}
