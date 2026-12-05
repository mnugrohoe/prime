import { Suspense } from "react";
import { PageLoading } from "@/components/states";
import { ProgressScreen } from "@/features/progress";

export { generateMetadata } from "@/features/progress";

export default function Page() {
  // own boundary: the screen reads the session and the plan file, so a client navigation shows the skeleton at once
  return (
    <Suspense fallback={<PageLoading />}>
      <ProgressScreen />
    </Suspense>
  );
}
