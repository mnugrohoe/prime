import { describe, expect, it } from "vitest";
import { originFrom } from "./app-url";

describe("originFrom", () => {
  it("takes APP_URL first, without a trailing slash", () => {
    expect(originFrom({ APP_URL: " https://prime.example/ ", VERCEL_PROJECT_PRODUCTION_URL: "other.vercel.app" })).toBe("https://prime.example");
  });

  it("falls back to Vercel's production address, then localhost in development", () => {
    expect(originFrom({ VERCEL_PROJECT_PRODUCTION_URL: "primehome-app.vercel.app" })).toBe("https://primehome-app.vercel.app");
    expect(originFrom({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  });

  it("has no address in production without configuration, rather than trusting the request", () => {
    expect(originFrom({ NODE_ENV: "production" })).toBeNull();
    expect(originFrom({ NODE_ENV: "production", APP_URL: "  " })).toBeNull();
  });
});
