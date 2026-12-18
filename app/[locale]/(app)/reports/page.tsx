import { Suspense } from "react";
import { BudgetSkeleton } from "@/components/states";
import { ReportsScreen } from "@/features/reports";

export { generateMetadata } from "@/features/reports";

export default function Page({ searchParams }: PageProps<"/[locale]/reports">) {
  // own boundary: the screen reads the session, the month and the person, so a client navigation shows its skeleton at once
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <ReportsScreen searchParams={searchParams} />
    </Suspense>
  );
}
