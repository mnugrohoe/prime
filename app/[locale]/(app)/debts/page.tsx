import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/states";
import { DebtsScreen } from "@/features/debts";

export { generateMetadata } from "@/features/debts";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <DebtsScreen />
    </Suspense>
  );
}
