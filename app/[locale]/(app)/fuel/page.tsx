import { Suspense } from "react";
import { AnalyticsAccountsSkeleton } from "@/components/states";
import { FuelScreen, generateMetadata } from "@/features/fuel";

export { generateMetadata };

export default function Page({ searchParams }: PageProps<"/[locale]/fuel">) {
  // own boundary: the screen reads the session and the address
  return (
    <Suspense fallback={<AnalyticsAccountsSkeleton />}>
      <FuelScreen searchParams={searchParams} />
    </Suspense>
  );
}
