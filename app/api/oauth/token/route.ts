import { preflight, tokenEndpoint } from "@/features/mcp";

// The OAuth token endpoint of the MCP door: an authorization code with its PKCE verifier, or a refresh token.
export const POST = tokenEndpoint;
export const OPTIONS = preflight;
