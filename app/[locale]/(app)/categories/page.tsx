import { Suspense } from "react";
import { CategoriesSkeleton } from "@/components/states";
import { CategoriesScreen } from "@/features/categories";

export { generateMetadata } from "@/features/categories";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <CategoriesScreen />
    </Suspense>
  );
}
