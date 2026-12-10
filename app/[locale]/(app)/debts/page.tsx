import { Suspense } from "react";
import { DebtsSkeleton } from "@/components/states";
import { DebtsScreen } from "@/features/debts";

export { generateMetadata } from "@/features/debts";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<DebtsSkeleton />}>
      <DebtsScreen />
    </Suspense>
  );
}
