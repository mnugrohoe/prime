import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { AnalyticsAccountsScreen } from "@/features/analytics-accounts";

export { generateMetadata } from "@/features/analytics-accounts";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <AnalyticsAccountsScreen />
    </Suspense>
  );
}
