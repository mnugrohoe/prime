import { describe, expect, it } from "vitest";
import { HOME_PATH, isOpenPath, isPublicPath, loginKind, safeNextPath, sessionStillValid } from "./auth.rules";

describe("isPublicPath", () => {
  it("knows the sign-in and reset pages", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/reset-password")).toBe(true);
    expect(isPublicPath("/dashboard")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("keeps a local path with its query", () => expect(safeNextPath("/transactions?x=1")).toBe("/transactions?x=1"));
  it("sends anything else to the dashboard", () => {
    for (const next of [undefined, 42, "", "https://evil.example", "//evil.example", "/\\evil", "/login", "/login?next=/x"])
      expect(safeNextPath(next)).toBe(HOME_PATH);
  });
});

describe("sessionStillValid", () => {
  it("holds while the version is current and the login is open", () => expect(sessionStillValid(3, 3, false)).toBe(true));
  it("ends when the version was raised", () => expect(sessionStillValid(2, 3, false)).toBe(false));
  it("ends when the login is locked", () => expect(sessionStillValid(3, 3, true)).toBe(false));
});

describe("loginKind", () => {
  it("reads an @ as an email, anything else as a username", () => {
    expect(loginKind("eko_sa")).toBe("username");
    expect(loginKind("Eko@Example.com")).toBe("email");
  });
});

describe("isOpenPath", () => {
  it("lets the OAuth consent page decide about the session itself", () => {
    expect(isOpenPath("/oauth/authorize")).toBe(true);
    expect(isOpenPath("/login")).toBe(false);
    expect(isOpenPath("/dashboard")).toBe(false);
  });
  it("keeps the authorize request through a sign-in", () => {
    const next = "/oauth/authorize?client_id=c1&state=xyz";
    expect(safeNextPath(next)).toBe(next);
  });
});
