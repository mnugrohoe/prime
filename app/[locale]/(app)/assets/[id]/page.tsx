import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { generateMetadata, VehicleScreen } from "@/features/vehicles";

export { generateMetadata };

export default function Page({ params }: PageProps<"/[locale]/assets/[id]">) {
  // own boundary: the screen reads the session and the address
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <VehicleScreen params={params} />
    </Suspense>
  );
}
