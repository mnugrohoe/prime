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

export const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(80).optional(),
  redirect_uris: z.array(z.string().max(500)).min(1).max(5),
  token_endpoint_auth_method: z.enum(["none"]).optional(),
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
export function originFrom(env: { APP_URL?: string; VERCEL_PROJECT_PRODUCTION_URL?: string; NODE_ENV?: string }): string | null {
  const configured = env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return env.NODE_ENV === "production" ? null : "http://localhost:3000";
}

export const resourcePath = "/api/mcp";
