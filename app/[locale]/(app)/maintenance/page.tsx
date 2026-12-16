import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { generateMetadata, MaintenanceScreen } from "@/features/maintenance";

export { generateMetadata };

export default function Page({ searchParams }: PageProps<"/[locale]/maintenance">) {
  // own boundary: the screen reads the session and the address
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <MaintenanceScreen searchParams={searchParams} />
    </Suspense>
  );
}
