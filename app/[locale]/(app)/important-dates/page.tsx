import { Suspense } from "react";
import { HeaderListSkeleton } from "@/components/states";
import { generateMetadata, ImportantDatesScreen } from "@/features/important-dates";

export { generateMetadata };

export default function Page() {
  // own boundary: the screen reads the session
  return (
    <Suspense fallback={<HeaderListSkeleton />}>
      <ImportantDatesScreen />
    </Suspense>
  );
}
