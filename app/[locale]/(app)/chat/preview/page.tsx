import { Suspense } from "react";
import { ChatSkeleton } from "@/components/states";
import { ChatPreviewScreen } from "@/features/chat";

export { generateMetadata } from "@/features/chat";

// The chat on assistant-ui, beside the one in use at /chat (docs/13-INTEGRATIONS.md §9b).
export default function Page() {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatPreviewScreen />
    </Suspense>
  );
}
