import { Suspense } from "react";
import { AccountDetailSkeleton } from "@/components/states";
import { ReconcileScreen } from "@/features/accounts";

export { generateReconcileMetadata as generateMetadata } from "@/features/accounts";

export default function Page({ params, searchParams }: PageProps<"/[locale]/accounts/[id]/reconcile">) {
  // own boundary: the screen reads the session and the range, so a navigation shows its skeleton at once
  return (
    <Suspense fallback={<AccountDetailSkeleton />}>
      <ReconcileScreen params={params} searchParams={searchParams} />
    </Suspense>
  );
}
