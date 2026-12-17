import { describe, expect, it } from "vitest";
import { adminLocked, HOME_PATH, sameEmail, isOpenPath, isPublicPath, lockedNow, loginKind, mayResendReset, MAX_FAILED_ATTEMPTS, safeNextPath, sessionStillValid } from "./auth.rules";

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
  it("refuses control characters a browser would drop (S5)", () => {
    for (const next of ["/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/x\u0000", "/\u007f/evil"])
      expect(safeNextPath(next)).toBe(HOME_PATH);
  });
});

describe("mayResendReset", () => {
  const now = new Date("2026-12-17T10:00:00Z");
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  it("sends the first link and one after the gap", () => {
    expect(mayResendReset([], now)).toBe(true);
    expect(mayResendReset([ago(5)], now)).toBe(true);
  });
  it("waits a moment between links and stops at three an hour", () => {
    expect(mayResendReset([ago(1)], now)).toBe(false);
    expect(mayResendReset([ago(10), ago(20), ago(30)], now)).toBe(false);
    expect(mayResendReset([ago(10), ago(20), ago(70)], now)).toBe(true);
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

describe("lockedNow (audit S4)", () => {
  const at = new Date("2026-12-17T10:00:00Z");
  const later = (minutes: number) => new Date(at.getTime() + minutes * 60_000);

  it("is open without a lock", () => {
    expect(lockedNow(null, 0, at)).toBe(false);
    expect(lockedNow(null, 3, at)).toBe(false);
  });

  it("ends a lock from wrong passwords after 15 minutes", () => {
    expect(lockedNow(at, MAX_FAILED_ATTEMPTS, later(0))).toBe(true);
    expect(lockedNow(at, MAX_FAILED_ATTEMPTS, later(14))).toBe(true);
    expect(lockedNow(at, MAX_FAILED_ATTEMPTS, later(15))).toBe(false);
    expect(lockedNow(at, MAX_FAILED_ATTEMPTS + 3, later(60))).toBe(false);
  });

  it("keeps an Admin's lock until it is lifted", () => {
    expect(lockedNow(at, 0, later(60 * 24 * 30))).toBe(true);
  });
});

describe("adminLocked (Cloudflare audit)", () => {
  const at = new Date("2026-12-17T10:00:00Z");
  it("is an Admin's lock only when the count is below the limit", () => {
    expect(adminLocked(at, 0)).toBe(true);
    expect(adminLocked(at, MAX_FAILED_ATTEMPTS - 1)).toBe(true);
  });
  it("is not a lock from wrong passwords, and not an open login", () => {
    expect(adminLocked(at, MAX_FAILED_ATTEMPTS)).toBe(false);
    expect(adminLocked(at, MAX_FAILED_ATTEMPTS + 2)).toBe(false);
    expect(adminLocked(null, 0)).toBe(false);
  });
});

describe("sameEmail (Cloudflare audit O-004)", () => {
  it("matches the typed email whatever its case", () => expect(sameEmail("Rina@Example.com", " rina@example.COM ")).toBe(true));
  it("does not let a wildcard stand for other letters", () => {
    expect(sameEmail("rina@example.com", "%@%")).toBe(false);
    expect(sameEmail("rina@example.com", "r_na@example.com")).toBe(false);
    expect(sameEmail(null, "%")).toBe(false);
  });
});
