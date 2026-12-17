import "server-only";
import { getCurrentUser } from "@/features/auth";
import { checkAuthorize, redirectWith } from "./mcp.authorize";
import { origin } from "./mcp.oauth.handlers";
import { authorizeParamsOf, authorizePath, silentAnswer } from "./mcp.oauth.rules";
import { logRefusal } from "./mcp.oauth.log";

// The authorization endpoint of the MCP door (RFC 6749 §3.1, the address in the server metadata). A route of its own, outside
// the app and its proxy, so the request is checked before anything else: a bad one goes back to the client as an error with a real
// redirect, prompt=none is answered at once, and a good one goes on to the sign-in and consent page, which never relies on
// whatever login the browser happens to hold (it checks the session itself and lets the member sign in, or switch, there).

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const go = (location: string) => new Response(null, { status: 302, headers: { Location: location, ...HEADERS } });

export async function authorize(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const params = authorizeParamsOf(url.searchParams);
  const issuer = origin();
  const check = await checkAuthorize(params);
  const page = () => go(new URL(authorizePath(params, true), url).toString());
  // an unknown client or address, or no server address configured: our own page says the request is not valid
  if (check.kind === "fatal" || !issuer) {
    logRefusal("authorize", !issuer ? "no server address configured" : "unknown client or redirect address not registered");
    return page();
  }
  if (check.kind === "error") logRefusal("authorize", `${check.error}: ${check.description}`);
  if (check.kind === "error") return go(redirectWith(check.redirectUri, { error: check.error, error_description: check.description, state: check.state }, issuer));
  if (check.prompt.has("none")) {
    const user = await getCurrentUser().catch(() => null);
    return go(redirectWith(check.redirectUri, { error: silentAnswer(user !== null), state: check.state }, issuer));
  }
  return page();
}
