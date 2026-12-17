import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

// The pure rules of the OAuth 2 door (C8, Q128; MCP authorization spec 2025-06-18 and 2026-07-28): which redirect addresses
// a client may register, PKCE S256, the scopes, and the shape and hashing of codes and tokens. No database here.

export const SCOPE_READ = "mcp:read";
export const SCOPE_WRITE = "mcp:write";
export const SCOPES = [SCOPE_READ, SCOPE_WRITE] as const;

export const CODE_SECONDS = 300;
export const ACCESS_SECONDS = 3600;
export const REFRESH_SECONDS = 30 * 24 * 3600;
export const TOKEN_PREFIX = "pmt_";
export const REFRESH_PREFIX = "pmr_";

/** A client's redirect address: HTTPS, or plain HTTP only on this machine (a desktop app's local listener). No fragment, no credentials. */
export function isAllowedRedirect(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
const loopback = (raw: string): URL | null => {
  if (!isAllowedRedirect(raw)) return null;
  const url = new URL(raw);
  return url.protocol === "http:" && LOOPBACK.includes(url.hostname) ? url : null;
};

/**
 * Is `sent` the registered address? Exactly, except that a desktop app's listener takes any free port: for http on this machine
 * the port may differ, everything else may not (RFC 8252 §7.3).
 */
export function matchesRedirect(registered: string, sent: string): boolean {
  if (registered === sent) return true;
  const [a, b] = [loopback(registered), loopback(sent)];
  return !!a && !!b && a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search;
}

/** The longest `state` carried: it goes back exactly as it came, so a longer one is refused and never cut. */
export const STATE_MAX = 4096;

export const registrationSchema = z.object({
  // a long name is shortened, not refused (RFC 7591 lets the server change what was asked)
  client_name: z.string().trim().min(1).transform((name) => name.slice(0, 80)).optional(),
  redirect_uris: z.array(z.string().max(500)).min(1).max(5),
  // only public clients exist here: whatever is asked, the answer says "none" and no secret is ever issued
  token_endpoint_auth_method: z.string().max(40).optional(),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  scope: z.string().max(200).optional(),
});

/** What a client may ask for in `scope`: known scopes only; read is always part of it. Unknown words are dropped. */
export function parseScope(raw: string | null | undefined): { write: boolean; scope: string } {
  const asked = new Set((raw ?? "").split(/\s+/).filter(Boolean));
  const write = asked.has(SCOPE_WRITE);
  return { write, scope: scopeString(write) };
}

export const scopeString = (write: boolean) => (write ? `${SCOPE_READ} ${SCOPE_WRITE}` : SCOPE_READ);
export const canWrite = (scope: string) => scope.split(" ").includes(SCOPE_WRITE);

/** RFC 7636: the verifier is 43 to 128 characters of the unreserved set. */
export const isVerifier = (value: string) => /^[A-Za-z0-9\-._~]{43,128}$/.test(value);
/** S256: base64url of the SHA-256 of the verifier, no padding. */
export const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
export const isChallenge = (value: string) => /^[A-Za-z0-9\-_]{43}$/.test(value);

export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");
const secret = (prefix: string) => prefix + randomBytes(32).toString("base64url");
export const newAccessToken = () => secret(TOKEN_PREFIX);
export const newRefreshToken = () => secret(REFRESH_PREFIX);
export const newCode = () => secret("pmc_");

/** The access token in an `Authorization: Bearer` header, when it has this door's shape. */
export function bearerOf(header: string | null): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match && match[1]!.startsWith(TOKEN_PREFIX) ? match[1]! : null;
}

/** The address the app is served at, from configuration and never from the request (a forged Host header must not change the issuer). */
export { originFrom } from "@/lib/app-url";

export const resourcePath = "/api/mcp";
/** The same resource (RFC 8707), with or without a trailing slash. */
export const sameResource = (sent: string, served: string) => sent.replace(/\/+$/, "") === served.replace(/\/+$/, "");

// ---- The authorization request (RFC 6749 §4.1.1, RFC 7636, RFC 8707) ----

/** The parameters of an authorization request, as the authorize endpoint and the consent page receive them. */
export type AuthorizeParams = Partial<Record<"response_type" | "client_id" | "redirect_uri" | "code_challenge" | "code_challenge_method" | "state" | "scope" | "resource" | "prompt", string>>;
export const AUTHORIZE_PARAMS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource", "prompt"] as const;

/** The path of the page where the member signs in and connects the app. The endpoint clients open is AUTHORIZE_ENDPOINT. */
export const AUTHORIZE_PAGE = "/oauth/authorize";
export const AUTHORIZE_ENDPOINT = "/api/oauth/authorize";

export type Prompt = "none" | "login" | "consent";
/** The `prompt` values this server knows (OpenID Connect §3.1.2.1, used by OAuth clients too); unknown words are ignored. */
export function promptOf(raw: string | null | undefined): Set<Prompt> {
  const known: Prompt[] = ["none", "login", "consent"];
  return new Set((raw ?? "").split(/\s+/).filter((word): word is Prompt => (known as string[]).includes(word)));
}

export type AuthorizeErrorCode = "invalid_request" | "unsupported_response_type" | "invalid_target" | "access_denied" | "login_required" | "consent_required";

export interface ClientLike {
  clientId: string;
  redirectUris: string[];
}

export type AuthorizeCheck =
  /** A valid request: the member may now sign in and decide. */
  | { kind: "ok"; redirectUri: string; state: string | null; challenge: string; resource: string; prompt: Set<Prompt> }
  /** The client or its redirect address cannot be trusted: shown on our page, never redirected anywhere (RFC 6749 §4.1.2.1). */
  | { kind: "fatal" }
  /** The client and its address are known, the rest is wrong: the error goes back to the client. */
  | { kind: "error"; redirectUri: string; state: string | null; error: AuthorizeErrorCode; description: string };

/**
 * Checks an authorization request against the client that sent it. Order matters: until the client and its redirect address are
 * known, nothing is sent back to that address; after that, every other mistake goes back to the client as an error.
 */
export function checkAuthorizeRequest(params: AuthorizeParams, client: ClientLike | null, resource: string | null): AuthorizeCheck {
  if (!resource || !client || params.client_id !== client.clientId) return { kind: "fatal" };
  const redirectUri = params.redirect_uri ?? (client.redirectUris.length === 1 ? client.redirectUris[0]! : "");
  if (!redirectUri || !client.redirectUris.some((registered) => matchesRedirect(registered, redirectUri))) return { kind: "fatal" };
  const state = params.state && params.state.length <= STATE_MAX ? params.state : null;
  const fail = (error: AuthorizeErrorCode, description: string): AuthorizeCheck => ({ kind: "error", redirectUri, state, error, description });

  if (params.state && params.state.length > STATE_MAX) return fail("invalid_request", "state is too long.");
  if (params.response_type !== "code") return fail("unsupported_response_type", "Only response_type=code is supported.");
  // PKCE with S256 is required (OAuth 2.1, MCP authorization): none, "plain" or a malformed challenge is refused
  if (!params.code_challenge) return fail("invalid_request", "code_challenge is required (PKCE).");
  if (params.code_challenge_method !== "S256") return fail("invalid_request", "code_challenge_method must be S256.");
  if (!isChallenge(params.code_challenge)) return fail("invalid_request", "code_challenge is not a valid S256 challenge.");
  // RFC 8707: a token can only be asked for this server's MCP endpoint
  if (params.resource && !sameResource(params.resource, resource)) return fail("invalid_target", "That resource is not served here.");
  const prompt = promptOf(params.prompt);
  if (prompt.has("none") && prompt.size > 1) return fail("invalid_request", "prompt=none cannot be combined with other values.");
  return { kind: "ok", redirectUri, state, challenge: params.code_challenge, resource, prompt };
}

/**
 * The authorize request again, as a local path to the page. Where a sign-in returns to, `prompt` is dropped (keepPrompt false), so
 * prompt=login asks for the password once and not again after it.
 */
export function authorizePath(params: AuthorizeParams, keepPrompt = false): string {
  const query = new URLSearchParams();
  for (const name of AUTHORIZE_PARAMS) {
    const value = params[name];
    if ((keepPrompt || name !== "prompt") && typeof value === "string" && value !== "") query.set(name, value);
  }
  const text = query.toString();
  return text ? `${AUTHORIZE_PAGE}?${text}` : AUTHORIZE_PAGE;
}

/** Only the authorize parameters from a request's query, each read once (a repeated parameter is a bad request: dropped). */
export function authorizeParamsOf(search: URLSearchParams | Record<string, string | string[] | undefined>): AuthorizeParams {
  const params: AuthorizeParams = {};
  for (const name of AUTHORIZE_PARAMS) {
    const values = search instanceof URLSearchParams ? search.getAll(name) : ([] as string[]).concat(search[name] ?? []);
    if (values.length === 1) params[name] = values[0];
  }
  return params;
}

/** What `prompt=none` answers: this server always asks the member, so it can never finish without them. */
/** Self-registrations allowed from one address an hour (audit S6), counted in memory per server instance: a floor, not exact. */
export const REGISTRATIONS_PER_HOUR = 10;

/** One more hit in a fixed window: a new window once the old one is over. */
export function countHit(current: { start: number; hits: number } | undefined, now: number, windowMs: number): { start: number; hits: number } {
  return !current || now - current.start >= windowMs ? { start: now, hits: 1 } : { start: current.start, hits: current.hits + 1 };
}

/** A client may name its redirect address at the token endpoint or, when the request left it out, omit it there too. */
export function sameRedirect(granted: string, sent: string | null, registered: string[]): boolean {
  if (sent) return sent === granted;
  return registered.length === 1 && matchesRedirect(registered[0]!, granted);
}
