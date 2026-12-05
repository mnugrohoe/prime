import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/states";
import { SettingsScreen } from "@/features/settings";

export { generateMetadata, generateStaticParams } from "@/features/settings";

export default function Page({ params }: PageProps<"/[locale]/settings/[section]">) {
  // own boundary: the screen reads the session, so a client navigation into it shows its skeleton at once
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsScreen params={params} />
    </Suspense>
  );
}
