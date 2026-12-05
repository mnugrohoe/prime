import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/states";
import { DashboardScreen } from "@/features/dashboard";

export { generateMetadata } from "@/features/dashboard";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardScreen />
    </Suspense>
  );
}
