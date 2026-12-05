import { Suspense } from "react";
import { AccountsSkeleton } from "@/components/states";
import { AccountsScreen } from "@/features/accounts";

export { generateMetadata } from "@/features/accounts";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<AccountsSkeleton />}>
      <AccountsScreen />
    </Suspense>
  );
}
