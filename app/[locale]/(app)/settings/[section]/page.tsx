import { SettingsScreen } from "@/features/settings";

export { generateMetadata, generateStaticParams } from "@/features/settings";

export default function Page({ params }: PageProps<"/[locale]/settings/[section]">) {
  return <SettingsScreen params={params} />;
}
