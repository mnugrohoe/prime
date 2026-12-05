import { Suspense } from "react";
import { TransactionsSkeleton } from "@/components/states";
import { TransactionsScreen } from "@/features/transactions";

export { generateMetadata } from "@/features/transactions";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<TransactionsSkeleton />}>
      <TransactionsScreen />
    </Suspense>
  );
}
