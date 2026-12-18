import { Suspense } from "react";
import { BudgetSkeleton } from "@/components/states";
import { CalendarScreen } from "@/features/calendar";

export { generateMetadata } from "@/features/calendar";

export default function Page({ searchParams }: PageProps<"/[locale]/calendar">) {
  // own boundary: the screen reads the session and the month, so a client navigation shows its skeleton at once
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <CalendarScreen searchParams={searchParams} />
    </Suspense>
  );
}
