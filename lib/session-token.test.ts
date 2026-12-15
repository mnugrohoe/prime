import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import type { SessionPayload } from "./session-token";

// The session cookie is the only thing between a visitor and the household's money.
const SECRET = "test-secret-that-is-at-least-32-characters-long";
let signSession: typeof import("./session-token").signSession;
let verifySessionToken: typeof import("./session-token").verifySessionToken;

beforeAll(async () => {
  process.env.AUTH_SECRET = SECRET;
  ({ signSession, verifySessionToken } = await import("./session-token"));
});

const payload: SessionPayload = { sid: "s1",
  userId: "u1",
  role: "ADMIN",
  person: "Istri",
  timezone: "Asia/Jakarta",
  locale: "id",
  sessionVersion: 3,
};
const sign = (claims: Record<string, unknown>, secret = SECRET, expires = "1h") =>
  new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(expires).sign(new TextEncoder().encode(secret));

describe("session token", () => {
  it("round-trips the payload", async () => {
    expect(await verifySessionToken(await signSession(payload))).toEqual(payload);
  });

  it("refuses a missing, garbled or tampered token", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();
    expect(await verifySessionToken("not.a.token")).toBeNull();
    const [head, body, sig] = (await signSession(payload)).split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, role: "DEVELOPER" })).toString("base64url");
    expect(await verifySessionToken(`${head}.${forged}.${sig}`)).toBeNull();
    expect(await verifySessionToken(`${head}.${body}.${sig!.slice(0, -2)}xx`)).toBeNull();
  });

  it("refuses a token signed with another secret, an unsigned one, or an expired one", async () => {
    expect(await verifySessionToken(await sign({ ...payload }, "another-secret-that-is-also-32-characters"))).toBeNull();
    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.`;
    expect(await verifySessionToken(none)).toBeNull();
    expect(await verifySessionToken(await sign({ ...payload }, SECRET, "-1s"))).toBeNull();
  });

  it("refuses a token without a user or a session version", async () => {
    expect(await verifySessionToken(await sign({ role: "ADMIN", sessionVersion: 1 }))).toBeNull();
    expect(await verifySessionToken(await sign({ userId: "u1", role: "ADMIN" }))).toBeNull();
    // made before the session manager: no device row
    expect(await verifySessionToken(await sign({ userId: "u1", sessionVersion: 1 }))).toBeNull();
  });

  it("reads an unknown role as MEMBER and fills defaults", async () => {
    const read = await verifySessionToken(await sign({ userId: "u1", sessionVersion: 1, sid: "s1", role: "OWNER" }));
    expect(read).toEqual({ userId: "u1", role: "MEMBER", person: null, timezone: "Asia/Jakarta", locale: "en", sessionVersion: 1, sid: "s1" });
  });
});
