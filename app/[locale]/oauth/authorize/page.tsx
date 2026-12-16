import { Suspense } from "react";
import { ConsentScreen } from "@/features/mcp/consent";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// The request is read inside the boundary, as the app's other pages do: reading it outside would block the prerender of the shell.
async function Consent({ searchParams }: { searchParams: SearchParams }) {
  return <ConsentScreen search={await searchParams} />;
}

// The sign-in and consent page of the MCP door's OAuth, outside the app shell: another AI app asks to use Prime as a member.
export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <Consent searchParams={searchParams} />
    </Suspense>
  );
}
