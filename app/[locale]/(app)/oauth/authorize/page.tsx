import { Suspense } from "react";
import { ConsentScreen } from "@/features/mcp/consent";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// The request is read inside the boundary, as the app's other pages do: reading it outside would block the prerender of the shell.
async function Consent({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const one = (name: string) => (typeof raw[name] === "string" ? (raw[name] as string) : undefined);
  return (
    <ConsentScreen
      params={{
        response_type: one("response_type"),
        client_id: one("client_id"),
        redirect_uri: one("redirect_uri"),
        code_challenge: one("code_challenge"),
        code_challenge_method: one("code_challenge_method"),
        state: one("state"),
        scope: one("scope"),
        resource: one("resource"),
      }}
    />
  );
}

// The consent page of the MCP door's OAuth: another AI app asks to use Prime as the signed-in member.
export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <Consent searchParams={searchParams} />
    </Suspense>
  );
}
