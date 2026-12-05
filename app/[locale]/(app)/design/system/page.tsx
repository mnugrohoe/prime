import { Suspense } from "react";
import { PageLoading } from "@/components/states";
import { DesignSystemScreen } from "@/features/design-system";

export { generateMetadata } from "@/features/design-system";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows the skeleton at once
  return (
    <Suspense fallback={<PageLoading />}>
      <DesignSystemScreen />
    </Suspense>
  );
}
