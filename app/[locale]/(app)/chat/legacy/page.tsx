import { Suspense } from "react";
import { ChatSkeleton } from "@/components/states";
import { ChatLegacyScreen } from "@/features/chat";

export { generateMetadata } from "@/features/chat";

// The chat before assistant-ui, beside the one at /chat.
export default function Page() {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatLegacyScreen />
    </Suspense>
  );
}
