import { beforeEach, describe, expect, it, vi } from "vitest";

// The authorization endpoint end to end, with the client store and the session replaced: which answer each request gets.
vi.mock("server-only", () => ({}));
const user = vi.hoisted(() => ({ current: null as null | { id: string } }));
vi.mock("@/features/auth", () => ({ getCurrentUser: async () => user.current }));
vi.mock("./mcp.oauth.store", () => ({
  findClient: async (id: string) => (id === "c1" ? { clientId: "c1", name: "Claude", redirectUris: ["https://claude.ai/api/mcp/auth_callback"] } : null),
}));
vi.mock("@/lib/app-log", () => ({ recordLog: async () => undefined }));

const { authorize } = await import("./mcp.authorize.endpoint");

const BASE = "https://prime.example";
const good = {
  response_type: "code",
  client_id: "c1",
  redirect_uri: "https://claude.ai/api/mcp/auth_callback",
  code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  code_challenge_method: "S256",
  state: "xyz",
  resource: `${BASE}/api/mcp`,
};
const call = async (params: Record<string, string>) => {
  const response = await authorize(new Request(`${BASE}/api/oauth/authorize?${new URLSearchParams(params)}`));
  expect(response.status).toBe(302);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return new URL(response.headers.get("Location")!);
};

beforeEach(() => {
  vi.stubEnv("APP_URL", BASE);
  user.current = null;
});

describe("GET /api/oauth/authorize", () => {
  it("opens the sign-in and consent page for a good request, whatever cookie the browser holds", async () => {
    for (const signedIn of [null, { id: "u1" }]) {
      user.current = signedIn;
      const location = await call(good);
      expect(location.origin + location.pathname).toBe(`${BASE}/oauth/authorize`);
      expect(location.searchParams.get("client_id")).toBe("c1");
      expect(location.searchParams.get("state")).toBe("xyz");
    }
  });

  it("keeps prompt=login for the page", async () => {
    expect((await call({ ...good, prompt: "login" })).searchParams.get("prompt")).toBe("login");
  });

  it("shows an unknown client or address on its own page, never sending it anywhere", async () => {
    for (const params of [{ ...good, client_id: "nope" }, { ...good, redirect_uri: "https://evil.example/cb" }]) {
      const location = await call(params);
      expect(location.origin).toBe(BASE);
      expect(location.pathname).toBe("/oauth/authorize");
    }
  });

  it("sends other mistakes back to the client with error, state and iss", async () => {
    const location = await call({ ...good, code_challenge_method: "plain" });
    expect(location.origin + location.pathname).toBe(good.redirect_uri);
    expect(location.searchParams.get("error")).toBe("invalid_request");
    expect(location.searchParams.get("state")).toBe("xyz");
    expect(location.searchParams.get("iss")).toBe(BASE);
  });

  it("answers prompt=none at once: login_required, or consent_required when signed in", async () => {
    expect((await call({ ...good, prompt: "none" })).searchParams.get("error")).toBe("login_required");
    user.current = { id: "u1" };
    expect((await call({ ...good, prompt: "none" })).searchParams.get("error")).toBe("consent_required");
  });
});
