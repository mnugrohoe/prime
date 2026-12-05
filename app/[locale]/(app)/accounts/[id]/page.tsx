import { Suspense } from "react";
import { AccountDetailSkeleton } from "@/components/states";
import { AccountDetailScreen } from "@/features/accounts";

export { generateDetailMetadata as generateMetadata } from "@/features/accounts";

export default function Page({ params }: PageProps<"/[locale]/accounts/[id]">) {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<AccountDetailSkeleton />}>
      <AccountDetailScreen params={params} />
    </Suspense>
  );
}
