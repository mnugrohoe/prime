import { Suspense } from "react";
import { PageLoading } from "@/components/states";
import { SettingsScreen } from "@/features/settings";

export { generateMetadata, generateStaticParams } from "@/features/settings";

export default function Page({ params }: PageProps<"/[locale]/settings/[section]">) {
  // own boundary: the screen reads the session, so a client navigation into it shows the skeleton at once
  return (
    <Suspense fallback={<PageLoading />}>
      <SettingsScreen params={params} />
    </Suspense>
  );
}
