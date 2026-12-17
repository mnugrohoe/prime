import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { VendorsScreen } from "@/features/vendors";

export { vendorsMetadata as generateMetadata } from "@/features/vendors";

export default function Page() {
  // own boundary: the screen reads the session
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <VendorsScreen />
    </Suspense>
  );
}
