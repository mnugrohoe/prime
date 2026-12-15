import { describe, expect, it } from "vitest";
import { bearerOf, canWrite, challengeOf, hashSecret, isAllowedRedirect, isChallenge, isVerifier, newAccessToken, originFrom, parseScope, registrationSchema } from "./mcp.oauth.rules";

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
  it("needs at least one redirect address and takes no secret method", () => {
    expect(registrationSchema.safeParse({ redirect_uris: [] }).success).toBe(false);
    expect(registrationSchema.safeParse({ client_name: "x", redirect_uris: ["https://a.com/cb"] }).success).toBe(true);
    expect(registrationSchema.safeParse({ redirect_uris: ["https://a.com/cb"], token_endpoint_auth_method: "client_secret_basic" }).success).toBe(false);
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
