import { Suspense } from "react";
import { z } from "zod";
import { notFound } from "next/navigation";
import { ChatSkeleton } from "@/components/states";
import { ChatRoomScreen } from "@/features/chat";

export { generateReviewMetadata as generateMetadata } from "@/features/chat";

// Another member's chat, read only, for a Developer (docs/13-INTEGRATIONS.md §9b, owner 2026-12-18).
export default function Page({ params }: { params: Promise<{ member: string }> }) {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: { params: Promise<{ member: string }> }) {
  const { member } = await params;
  if (!z.uuid().safeParse(member).success) notFound();
  return <ChatRoomScreen member={member} />;
}
