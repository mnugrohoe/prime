import { describe, expect, it } from "vitest";
import { SNOOZE_DAYS, shouldAskPush, snoozeUntil } from "./push-prompt.rules";

const base = { state: "off" as const, now: 1_000_000, snoozedUntil: null, never: false, guidePending: false };

describe("shouldAskPush", () => {
  it("asks a device that is not subscribed and has not been asked", () => {
    expect(shouldAskPush(base)).toBe(true);
  });
  it("does not ask when on, blocked, unsupported or waiting to be installed", () => {
    for (const state of ["on", "denied", "unsupported", "install", "checking"] as const) expect(shouldAskPush({ ...base, state })).toBe(false);
  });
  it("waits for the install guide and respects never", () => {
    expect(shouldAskPush({ ...base, guidePending: true })).toBe(false);
    expect(shouldAskPush({ ...base, never: true })).toBe(false);
  });
  it("stays quiet for seven days after Not now", () => {
    const until = snoozeUntil(base.now);
    expect(until - base.now).toBe(SNOOZE_DAYS * 86_400_000);
    expect(shouldAskPush({ ...base, snoozedUntil: until })).toBe(false);
    expect(shouldAskPush({ ...base, now: until, snoozedUntil: until })).toBe(true);
  });
});
