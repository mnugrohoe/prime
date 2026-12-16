import { Suspense } from "react";
import { HeaderListSkeleton } from "@/components/states";
import { AssetsScreen } from "@/features/assets";

export { generateMetadata } from "@/features/assets";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<HeaderListSkeleton />}>
      <AssetsScreen />
    </Suspense>
  );
}
