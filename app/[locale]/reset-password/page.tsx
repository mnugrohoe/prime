import { ResetScreen } from "@/features/auth";

export { generateResetMetadata as generateMetadata } from "@/features/auth";

export default function Page({ searchParams }: PageProps<"/[locale]/reset-password">) {
  return <ResetScreen searchParams={searchParams} />;
}
