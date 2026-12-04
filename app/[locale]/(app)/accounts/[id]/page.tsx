import { AccountDetailScreen } from "@/features/accounts";

export { generateDetailMetadata as generateMetadata } from "@/features/accounts";

export default function Page({ params }: PageProps<"/[locale]/accounts/[id]">) {
  return <AccountDetailScreen params={params} />;
}
