import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/states";
import { BudgetScreen } from "@/features/budgets";

export { generateMetadata } from "@/features/budgets";

export default function Page({ searchParams }: PageProps<"/[locale]/budget">) {
  // own boundary: the screen reads the session and the month, so a client navigation shows its skeleton at once
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <BudgetScreen searchParams={searchParams} />
    </Suspense>
  );
}
