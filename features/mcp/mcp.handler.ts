import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { recordLog } from "@/lib/app-log";
import { runAsApi } from "@/lib/api-context";
import { origin } from "./mcp.oauth.handlers";
import { SCOPE_READ } from "./mcp.oauth.rules";
import { authenticate, hit, RATE_LIMIT, RATE_WINDOW_SECONDS, type McpCaller } from "./mcp.auth";
import { GUIDE } from "./mcp.guide";
import { registerResourceTools } from "./mcp.resources";
import { registerTools } from "./mcp.tools";

// The MCP door (C8, Q127): one endpoint, `POST /api/mcp`, Streamable HTTP in its stateless form (a fresh server per request, a
// JSON answer, nothing kept between calls), so it runs the same on a laptop and on Vercel. Every tool runs as the caller's member
// through the app's own actions (lib/api-context.ts), so a tool can do what that member can do and nothing more.

const SECURITY = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  // a browser-based client (the MCP Inspector) calls this from another origin; the credential is a bearer token, never a cookie
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};

function refuse(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
    status,
    headers: { "Content-Type": "application/json", ...SECURITY, ...headers },
  });
}

/** What a 401 tells a client about where to sign in (RFC 9728): the address of the resource metadata, which names the authorization server. */
function unauthorized(): Response {
  const base = origin();
  const challenge = base ? `Bearer realm="prime", resource_metadata="${base}/.well-known/oauth-protected-resource/api/mcp", scope="${SCOPE_READ}"` : 'Bearer realm="prime"';
  return refuse(401, "-32001", "Sign in with OAuth, or send a valid API key as Authorization: Bearer <key>.", { "WWW-Authenticate": challenge });
}

export async function handleMcp(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...SECURITY, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, X-API-Key, Mcp-Protocol-Version, Mcp-Session-Id", "Access-Control-Max-Age": "86400" } });
  // stateless: there is no stream to open and no session to close
  // a client that probes with GET and no credential is told where to sign in, the same as with POST
  if (request.method !== "POST") return request.headers.has("authorization") || request.headers.has("x-api-key") ? refuse(405, "-32000", "Use POST.", { Allow: "POST" }) : unauthorized();
  let caller: McpCaller | null;
  try {
    caller = await authenticate(request.headers);
  } catch (error) {
    void recordLog("mcp.auth", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return refuse(500, "-32603", "The credential could not be checked. Try again.");
  }
  if (!caller) return unauthorized();
  try {
    if ((await hit(caller)) > RATE_LIMIT) return refuse(429, "-32002", `At most ${RATE_LIMIT} calls a minute.`, { "Retry-After": String(RATE_WINDOW_SECONDS) });
  } catch (error) {
    void recordLog("mcp.rate", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return refuse(500, "-32603", "The call could not be counted. Try again.");
  }

  const server = new McpServer({ name: "prime", version: "0.1.18" }, { instructions: GUIDE });
  registerTools(server);
  registerResourceTools(server, caller);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await runAsApi(`mcp:${caller.id}`, caller.user, () => transport.handleRequest(request));
  } catch (error) {
    void recordLog("mcp.request", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return refuse(500, "-32603", "Something went wrong. Try again.");
  } finally {
    await server.close().catch(() => undefined);
  }
}
