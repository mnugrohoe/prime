import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { tasksMetadata, TasksScreen } from "@/features/maintenance";

export { tasksMetadata as generateMetadata };

export default function Page() {
  // own boundary: the screen reads the session
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <TasksScreen />
    </Suspense>
  );
}
