import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { AssetsScreen } from "@/features/assets";

export { generateMetadata } from "@/features/assets";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <AssetsScreen />
    </Suspense>
  );
}
