import { Suspense } from "react";
import { MoreSkeleton } from "@/components/states";
import { MoreScreen } from "@/features/more";

export { generateMetadata } from "@/features/more";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<MoreSkeleton />}>
      <MoreScreen />
    </Suspense>
  );
}
