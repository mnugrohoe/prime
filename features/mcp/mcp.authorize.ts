import "server-only";
import { resourceUrl } from "./mcp.oauth.handlers";
import { isChallenge, parseScope } from "./mcp.oauth.rules";
import { findClient, type OAuthClient } from "./mcp.oauth.store";

// What an authorization request must be before the consent page shows it or the action trusts it. A request that fails is never
// redirected anywhere: the redirect address is only believed when it matches one the client registered, exactly.

export type AuthorizeParams = Partial<Record<"response_type" | "client_id" | "redirect_uri" | "code_challenge" | "code_challenge_method" | "state" | "scope" | "resource", string>>;

export interface AuthorizeRequest {
  client: OAuthClient;
  redirectUri: string;
  state: string | null;
  challenge: string;
  resource: string;
  asksWrite: boolean;
}

export async function checkAuthorize(params: AuthorizeParams): Promise<AuthorizeRequest | null> {
  const wanted = resourceUrl();
  if (!wanted || params.response_type !== "code" || !params.client_id) return null;
  const client = await findClient(params.client_id).catch(() => null);
  if (!client) return null;
  const redirectUri = params.redirect_uri ?? (client.redirectUris.length === 1 ? client.redirectUris[0]! : "");
  if (!client.redirectUris.includes(redirectUri)) return null;
  // PKCE with S256 is required (OAuth 2.1); a client that sends none, or "plain", is refused
  if (params.code_challenge_method !== "S256" || !params.code_challenge || !isChallenge(params.code_challenge)) return null;
  if (params.resource && params.resource !== wanted) return null;
  return { client, redirectUri, state: params.state?.slice(0, 500) ?? null, challenge: params.code_challenge, resource: wanted, asksWrite: parseScope(params.scope).write };
}

/** The client's redirect address with the answer added (RFC 6749 §4.1.2, and `iss` per RFC 9207). */
export function redirectWith(redirectUri: string, answer: Record<string, string | null>, issuer: string): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries({ ...answer, iss: issuer })) if (value !== null) url.searchParams.set(key, value);
  return url.toString();
}
