import { describe, expect, it } from "vitest";
import { authorizeParamsOf, authorizePath, bearerOf, canWrite, challengeOf, checkAuthorizeRequest, hashSecret, isAllowedRedirect, isChallenge, isVerifier, newAccessToken, originFrom, parseScope, promptOf, registrationSchema, matchesRedirect, sameRedirect, countHit, type AuthorizeParams } from "./mcp.oauth.rules";

describe("redirect addresses", () => {
  it("accepts https and a local http listener", () => {
    expect(isAllowedRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirect("http://localhost:6274/oauth/callback")).toBe(true);
    expect(isAllowedRedirect("http://127.0.0.1:8080/cb")).toBe(true);
  });
  it("refuses plain http elsewhere, fragments, credentials, other schemes and junk", () => {
    for (const bad of ["http://example.com/cb", "https://x.com/cb#frag", "https://u:p@x.com/cb", "javascript:alert(1)", "myapp://cb", "not a url", "http://localhost.evil.com/cb"]) {
      expect(isAllowedRedirect(bad), bad).toBe(false);
    }
  });
});

describe("PKCE S256", () => {
  it("matches the RFC 7636 example", () => {
    expect(challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
  it("checks the shape of a verifier and a challenge", () => {
    expect(isVerifier("a".repeat(43))).toBe(true);
    expect(isVerifier("a".repeat(42))).toBe(false);
    expect(isVerifier("a".repeat(129))).toBe(false);
    expect(isVerifier(`${"a".repeat(42)}!`)).toBe(false);
    expect(isChallenge("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")).toBe(true);
    expect(isChallenge("short")).toBe(false);
  });
});

describe("scopes", () => {
  it("always gives read and gives write only when it was asked for", () => {
    expect(parseScope(undefined)).toEqual({ write: false, scope: "mcp:read" });
    expect(parseScope("mcp:read")).toEqual({ write: false, scope: "mcp:read" });
    expect(parseScope("mcp:write admin openid")).toEqual({ write: true, scope: "mcp:read mcp:write" });
    expect(canWrite("mcp:read mcp:write")).toBe(true);
    expect(canWrite("mcp:read")).toBe(false);
  });
});

describe("tokens", () => {
  it("makes unguessable, prefixed tokens and keeps only a hash", () => {
    const a = newAccessToken();
    expect(a).toMatch(/^pmt_[A-Za-z0-9_-]{43}$/);
    expect(newAccessToken()).not.toBe(a);
    expect(hashSecret(a)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("reads only this door's bearer tokens", () => {
    expect(bearerOf("Bearer pmt_abc")).toBe("pmt_abc");
    expect(bearerOf("bearer pmt_abc")).toBe("pmt_abc");
    expect(bearerOf("Bearer prime_abc")).toBeNull();
    expect(bearerOf(null)).toBeNull();
  });
});

describe("registration", () => {
  it("needs at least one redirect address; a client that asks for a secret method is still registered", () => {
    expect(registrationSchema.safeParse({ redirect_uris: [] }).success).toBe(false);
    expect(registrationSchema.safeParse({ client_name: "x", redirect_uris: ["https://a.com/cb"] }).success).toBe(true);
    expect(registrationSchema.safeParse({ redirect_uris: ["https://a.com/cb"], token_endpoint_auth_method: "client_secret_basic" }).success).toBe(true);
  });
});

describe("origin", () => {
  it("comes from configuration, never the request", () => {
    expect(originFrom({ APP_URL: "https://prime.example/" })).toBe("https://prime.example");
    expect(originFrom({ VERCEL_PROJECT_PRODUCTION_URL: "primehome-app.vercel.app" })).toBe("https://primehome-app.vercel.app");
    expect(originFrom({ NODE_ENV: "development" })).toBe("http://localhost:3000");
    expect(originFrom({ NODE_ENV: "production" })).toBeNull();
  });
});

describe("the authorization request", () => {
  const resource = "https://prime.example/api/mcp";
  const client = { clientId: "c1", redirectUris: ["https://claude.ai/api/mcp/auth_callback"] };
  const good: AuthorizeParams = {
    response_type: "code",
    client_id: "c1",
    redirect_uri: "https://claude.ai/api/mcp/auth_callback",
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
    state: "xyz",
    resource,
  };

  it("accepts a complete request", () => {
    const check = checkAuthorizeRequest(good, client, resource);
    expect(check).toMatchObject({ kind: "ok", redirectUri: good.redirect_uri, state: "xyz", resource });
  });

  it("never redirects for an unknown client or address, or with no server address", () => {
    expect(checkAuthorizeRequest(good, null, resource).kind).toBe("fatal");
    expect(checkAuthorizeRequest({ ...good, client_id: "other" }, client, resource).kind).toBe("fatal");
    expect(checkAuthorizeRequest({ ...good, redirect_uri: "https://evil.example/cb" }, client, resource).kind).toBe("fatal");
    expect(checkAuthorizeRequest({ ...good, redirect_uri: "https://claude.ai/api/mcp/auth_callback/" }, client, resource).kind).toBe("fatal");
    expect(checkAuthorizeRequest(good, client, null).kind).toBe("fatal");
  });

  it("uses the only registered address when the request leaves it out, but not when there are several", () => {
    const noRedirect: AuthorizeParams = { ...good, redirect_uri: undefined };
    expect(checkAuthorizeRequest(noRedirect, client, resource)).toMatchObject({ kind: "ok", redirectUri: client.redirectUris[0] });
    expect(checkAuthorizeRequest(noRedirect, { ...client, redirectUris: [...client.redirectUris, "http://localhost:3334/cb"] }, resource).kind).toBe("fatal");
  });

  it("sends every other mistake back to the client, with its state", () => {
    const cases: [AuthorizeParams, string][] = [
      [{ ...good, response_type: "token" }, "unsupported_response_type"],
      [{ ...good, code_challenge: undefined }, "invalid_request"],
      [{ ...good, code_challenge_method: "plain" }, "invalid_request"],
      [{ ...good, code_challenge_method: undefined }, "invalid_request"],
      [{ ...good, code_challenge: "short" }, "invalid_request"],
      [{ ...good, resource: "https://other.example/api/mcp" }, "invalid_target"],
      [{ ...good, prompt: "none login" }, "invalid_request"],
    ];
    for (const [params, error] of cases) {
      expect(checkAuthorizeRequest(params, client, resource), error).toMatchObject({ kind: "error", error, state: "xyz", redirectUri: good.redirect_uri });
    }
  });

  it("returns a long state as it came, refuses an endless one and leaves an empty one out", () => {
    expect(checkAuthorizeRequest({ ...good, state: "s".repeat(900) }, client, resource)).toMatchObject({ state: "s".repeat(900) });
    expect(checkAuthorizeRequest({ ...good, state: "s".repeat(5000) }, client, resource)).toMatchObject({ kind: "error", error: "invalid_request", state: null });
    expect(checkAuthorizeRequest({ ...good, state: "" }, client, resource)).toMatchObject({ state: null });
  });

  it("reads prompt", () => {
    expect([...promptOf("login consent junk")]).toEqual(["login", "consent"]);
    expect(promptOf(undefined).size).toBe(0);
    expect(checkAuthorizeRequest({ ...good, prompt: "login" }, client, resource)).toMatchObject({ kind: "ok" });
  });

  it("builds the page path again, dropping prompt after a sign-in", () => {
    const path = authorizePath({ ...good, prompt: "login" });
    expect(path.startsWith("/oauth/authorize?")).toBe(true);
    const query = new URL(path, "https://x.example").searchParams;
    expect(query.get("client_id")).toBe("c1");
    expect(query.get("code_challenge")).toBe(good.code_challenge);
    expect(query.has("prompt")).toBe(false);
    expect(new URL(authorizePath({ ...good, prompt: "login" }, true), "https://x.example").searchParams.get("prompt")).toBe("login");
  });

  it("reads only the authorize parameters, and drops one that is repeated", () => {
    const params = authorizeParamsOf(new URLSearchParams("client_id=c1&state=a&state=b&other=1"));
    expect(params).toEqual({ client_id: "c1" });
    expect(authorizeParamsOf({ client_id: "c1", state: ["a", "b"], scope: "mcp:read" })).toEqual({ client_id: "c1", scope: "mcp:read" });
  });
});

describe("a loopback listener on any port (RFC 8252)", () => {
  it("lets only the port differ, and only for http on this machine", () => {
    expect(matchesRedirect("http://127.0.0.1/callback", "http://127.0.0.1:52011/callback")).toBe(true);
    expect(matchesRedirect("http://localhost:7777/cb", "http://localhost:8888/cb")).toBe(true);
    for (const sent of ["http://localhost:8888/other", "http://127.0.0.1:8888/cb", "http://localhost:8888/cb?x=1", "https://localhost:8888/cb", "http://evil.example/cb"])
      expect(matchesRedirect("http://localhost:7777/cb", sent), sent).toBe(false);
    expect(matchesRedirect("https://a.example/cb", "https://a.example:8443/cb")).toBe(false);
  });
});

describe("the redirect address at the token endpoint", () => {
  it("must match when sent, and may be left out only when the client has one", () => {
    expect(sameRedirect("https://a.example/cb", "https://a.example/cb", ["https://a.example/cb"])).toBe(true);
    expect(sameRedirect("https://a.example/cb", "https://b.example/cb", ["https://a.example/cb"])).toBe(false);
    expect(sameRedirect("https://a.example/cb", null, ["https://a.example/cb"])).toBe(true);
    expect(sameRedirect("https://a.example/cb", null, ["https://a.example/cb", "https://b.example/cb"])).toBe(false);
  });
});

describe("countHit", () => {
  it("counts within the window and starts again after it", () => {
    const first = countHit(undefined, 1000, 60_000);
    expect(first).toEqual({ start: 1000, hits: 1 });
    expect(countHit(first, 30_000, 60_000)).toEqual({ start: 1000, hits: 2 });
    expect(countHit({ start: 1000, hits: 9 }, 61_000, 60_000)).toEqual({ start: 61_000, hits: 1 });
  });
});
