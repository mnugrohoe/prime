import { Suspense } from "react";
import { NotificationsSkeleton } from "@/components/states";
import { NotificationsScreen } from "@/features/notifications";

export { generateMetadata } from "@/features/notifications";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<NotificationsSkeleton />}>
      <NotificationsScreen />
    </Suspense>
  );
}
