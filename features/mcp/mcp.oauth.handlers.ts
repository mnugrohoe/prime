import "server-only";
import { recordLog } from "@/lib/app-log";
import { WindowCounter, clientAddress } from "@/lib/rate-window";
import { ACCESS_SECONDS, AUTHORIZE_ENDPOINT, REGISTRATIONS_PER_HOUR, REGISTRATIONS_PER_HOUR_ALL, SCOPES, challengeOf, isAllowedRedirect, isVerifier, originFrom, registrationSchema, resourcePath, sameRedirect, sameResource } from "./mcp.oauth.rules";
import { logRefusal } from "./mcp.oauth.log";
import { createClient, exchangeCode, findClient, rotateRefresh } from "./mcp.oauth.store";

// The OAuth 2 endpoints another AI app talks to (MCP authorization spec): the two metadata documents, client registration
// (RFC 7591) and the token endpoint. The authorization endpoint is mcp.authorize.endpoint.ts; it opens the sign-in and consent
// page (app/[locale]/oauth/authorize, outside the app shell).

export const origin = () => originFrom(process.env);
/** The address clients send as `resource` (RFC 8707) and that a token is issued for. */
export const resourceUrl = () => (origin() ? `${origin()}${resourcePath}` : null);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};
const NO_STORE = { "Cache-Control": "no-store", Pragma: "no-cache" };

export const preflight = () => new Response(null, { status: 204, headers: { ...CORS, "Access-Control-Max-Age": "86400" } });

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });
}
const oauthError = (status: number, error: string, description: string) => json(status, { error, error_description: description }, NO_STORE);
const notSetUp = () => json(503, { error: "temporarily_unavailable", error_description: "The server address is not configured (APP_URL)." }, NO_STORE);

/** RFC 9728: what this resource is and who signs its callers in. Served at the root and at the resource's own path. */
export function protectedResourceMetadata(): Response {
  const base = origin();
  if (!base) return notSetUp();
  return json(200, { resource: `${base}${resourcePath}`, authorization_servers: [base], scopes_supported: [...SCOPES], bearer_methods_supported: ["header"], resource_name: "Prime" }, { "Cache-Control": "public, max-age=300" });
}

/** RFC 8414: where to authorize, where to get a token, where to register. */
export function authorizationServerMetadata(): Response {
  const base = origin();
  if (!base) return notSetUp();
  return json(
    200,
    {
      issuer: base,
      authorization_endpoint: `${base}${AUTHORIZE_ENDPOINT}`,
      token_endpoint: `${base}/api/oauth/token`,
      registration_endpoint: `${base}/api/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: [...SCOPES],
      authorization_response_iss_parameter_supported: true,
    },
    { "Cache-Control": "public, max-age=300" },
  );
}

const registrations = new WindowCounter(3_600_000);
const ALL = "*";

/** RFC 7591: a client says who it is and where it may be sent back. Public clients only (no secret; PKCE protects the code). */
export async function register(request: Request): Promise<Response> {
  if (!origin()) return notSetUp();
  // open to anyone: one address may register only a few clients an hour (S6), keyed on the address the platform set, and every
  // address together only so many, so rotating addresses cannot fill the table (F-47a0b31b5b, F-a07686730a)
  const now = Date.now();
  if (registrations.hit(clientAddress(request.headers), now) > REGISTRATIONS_PER_HOUR) {
    logRefusal("register", "too many registrations from one address");
    return oauthError(429, "temporarily_unavailable", "Too many registrations. Try again later.");
  }
  if (registrations.hit(ALL, now) > REGISTRATIONS_PER_HOUR_ALL) {
    logRefusal("register", "too many registrations this hour");
    return oauthError(429, "temporarily_unavailable", "Too many registrations. Try again later.");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logRefusal("register", "not a JSON body");
    return oauthError(400, "invalid_client_metadata", "Send a JSON body.");
  }
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    logRefusal("register", `invalid fields: ${parsed.error.issues.map((i) => i.path.join(".") || "body").join(", ")}`);
    return oauthError(400, "invalid_client_metadata", "Send redirect_uris (1 to 5) and, optionally, client_name.");
  }
  const bad = parsed.data.redirect_uris.find((uri) => !isAllowedRedirect(uri));
  if (bad) {
    logRefusal("register", `redirect address not allowed (scheme ${bad.split(":")[0]!.slice(0, 40)})`);
    return oauthError(400, "invalid_redirect_uri", "A redirect address must be https, or http on localhost, with no fragment.");
  }
  try {
    const client = await createClient(parsed.data.client_name ?? "Unnamed app", parsed.data.redirect_uris);
    return json(
      201,
      {
        client_id: client.clientId,
        client_name: client.name,
        redirect_uris: client.redirectUris,
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      },
      NO_STORE,
    );
  } catch (error) {
    void recordLog("mcp.oauth.register", error instanceof Error ? error.message : String(error), "warn");
    return oauthError(503, "temporarily_unavailable", "Registration is not available right now.");
  }
}

/** The token endpoint: an authorization code (with its PKCE verifier) or a refresh token for a new pair. */
export async function token(request: Request): Promise<Response> {
  const wanted = resourceUrl();
  if (!wanted) return notSetUp();
  const form = new URLSearchParams(await request.text().catch(() => ""));
  const grantType = form.get("grant_type");
  const clientId = form.get("client_id") ?? basicClientId(request.headers.get("authorization"));
  const client = await findClient(clientId).catch(() => null);
  const refuse = (status: number, error: string, description: string, why = error) => {
    logRefusal("token", `${why} (grant_type ${grantType?.slice(0, 40) ?? "missing"})`);
    return oauthError(status, error, description);
  };
  if (!client) return refuse(401, "invalid_client", "Unknown client. Register first.", clientId ? "unknown client_id" : "no client_id");
  // RFC 8707: when the client names a resource, it must be this one
  const resource = form.get("resource");
  if (resource && !sameResource(resource, wanted)) return refuse(400, "invalid_target", "That resource is not served here.");

  try {
    if (grantType === "authorization_code") {
      const code = form.get("code") ?? "";
      const verifier = form.get("code_verifier") ?? "";
      const redirectUri = form.get("redirect_uri");
      if (!code || !isVerifier(verifier)) return refuse(400, "invalid_request", "Send code and a code_verifier of 43 to 128 characters.");
      const issued = await exchangeCode(code, (grant) => grant.clientId === client.clientId && sameRedirect(grant.redirectUri, redirectUri, client.redirectUris) && challengeOf(verifier) === grant.challenge);
      // one answer for every reason: unknown, used, expired, another client, another address, a wrong verifier
      return issued ? tokens(issued) : refuse(400, "invalid_grant", "The code is not valid.");
    }
    if (grantType === "refresh_token") {
      const issued = await rotateRefresh(form.get("refresh_token") ?? "", client.clientId);
      return issued ? tokens(issued) : refuse(400, "invalid_grant", "The refresh token is not valid. Sign in again.");
    }
  } catch (error) {
    void recordLog("mcp.oauth.token", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return oauthError(500, "server_error", "Try again.");
  }
  return refuse(400, "unsupported_grant_type", "Use authorization_code or refresh_token.");
}

/** A public client that still names itself with HTTP Basic (`id:`): only the id is read, there is no secret to check. */
function basicClientId(header: string | null): string {
  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(header ?? "");
  if (!match) return "";
  try {
    return decodeURIComponent(Buffer.from(match[1]!, "base64").toString("utf8").split(":")[0] ?? "");
  } catch {
    return "";
  }
}

const tokens = (issued: { accessToken: string; refreshToken: string; expiresIn: number; scope: string }) =>
  json(200, { access_token: issued.accessToken, token_type: "Bearer", expires_in: issued.expiresIn ?? ACCESS_SECONDS, refresh_token: issued.refreshToken, scope: issued.scope }, NO_STORE);
