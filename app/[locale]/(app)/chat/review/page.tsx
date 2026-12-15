import { Suspense } from "react";
import { ChatSkeleton } from "@/components/states";
import { ChatReviewScreen } from "@/features/chat";

export { generateReviewMetadata as generateMetadata } from "@/features/chat";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatReviewScreen />
    </Suspense>
  );
}
