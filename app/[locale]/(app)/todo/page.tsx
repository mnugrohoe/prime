import { Suspense } from "react";
import { TodosSkeleton } from "@/components/states";
import { TodosScreen } from "@/features/todos";

export { generateMetadata } from "@/features/todos";

export default function Page() {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<TodosSkeleton />}>
      <TodosScreen />
    </Suspense>
  );
}
