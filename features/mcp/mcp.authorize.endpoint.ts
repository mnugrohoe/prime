import "server-only";
import { checkAuthorize } from "./mcp.authorize";
import { origin } from "./mcp.oauth.handlers";
import { authorizeParamsOf, authorizePath } from "./mcp.oauth.rules";
import { logRefusal } from "./mcp.oauth.log";

// The authorization endpoint of the MCP door (RFC 6749 §3.1, the address in the server metadata). A route of its own, outside
// the app and its proxy, so the request is checked before anything else. Nothing here sends the browser to a client's address by
// itself: anyone can register a client, so an automatic error redirect would let Prime's address forward to any site, and an
// instant prompt=none answer would tell any site whether the browser is signed in (audit S6, 2026-12-17). A bad request is shown
// on Prime's own page; every other one, prompt=none too, goes on to the sign-in and consent page, which never relies on whatever
// login the browser happens to hold (it checks the session itself and lets the member sign in, or switch, there). Only the
// member's own Connect or Cancel there sends the browser back to the client.

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const go = (location: string) => new Response(null, { status: 302, headers: { Location: location, ...HEADERS } });

export async function authorize(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const params = authorizeParamsOf(url.searchParams);
  const issuer = origin();
  const check = await checkAuthorize(params);
  const page = () => go(new URL(authorizePath(params, true), url).toString());
  // an unknown client or address, a bad request, or no server address configured: our own page says the request is not valid
  if (check.kind === "fatal" || !issuer) logRefusal("authorize", !issuer ? "no server address configured" : "unknown client or redirect address not registered");
  else if (check.kind === "error") logRefusal("authorize", `${check.error}: ${check.description}`);
  return page();
}
