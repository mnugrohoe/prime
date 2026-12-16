import "server-only";
import { resourceUrl } from "./mcp.oauth.handlers";
import { checkAuthorizeRequest, type AuthorizeCheck, type AuthorizeParams } from "./mcp.oauth.rules";
import { findClient, type OAuthClient } from "./mcp.oauth.store";

// What an authorization request must be before the endpoint forwards it, the page shows it or the action trusts it. The rules
// are pure (checkAuthorizeRequest); this adds the client from the database. A request whose client or redirect address is not
// known is never redirected anywhere: the address is only believed when it matches one the client registered, exactly.

export type { AuthorizeParams };
export type AuthorizeResult = Exclude<AuthorizeCheck, { kind: "ok" }> | (Extract<AuthorizeCheck, { kind: "ok" }> & { client: OAuthClient });

export async function checkAuthorize(params: AuthorizeParams): Promise<AuthorizeResult> {
  const client = params.client_id ? await findClient(params.client_id).catch(() => null) : null;
  const check = checkAuthorizeRequest(params, client, resourceUrl());
  return check.kind === "ok" && client ? { ...check, client } : check.kind === "ok" ? { kind: "fatal" } : check;
}

/** The client's redirect address with the answer added (RFC 6749 §4.1.2, and `iss` per RFC 9207). */
export function redirectWith(redirectUri: string, answer: Record<string, string | null>, issuer: string): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries({ ...answer, iss: issuer })) if (value !== null) url.searchParams.set(key, value);
  return url.toString();
}
