import { Suspense } from "react";
import { ChatSkeleton } from "@/components/states";
import { ChatScreen } from "@/features/chat";

export { generateMetadata } from "@/features/chat";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatScreen />
    </Suspense>
  );
}
