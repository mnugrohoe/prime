import { Suspense } from "react";
import { RecurringSkeleton } from "@/components/states";
import { RecurringScreen } from "@/features/recurring";

export { generateMetadata } from "@/features/recurring";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<RecurringSkeleton />}>
      <RecurringScreen />
    </Suspense>
  );
}
