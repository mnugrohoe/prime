import { describe, expect, it } from "vitest";
import { isGone, isPushEndpoint, subscriptionSchema } from "./push.rules";

describe("push rules", () => {
  it("accepts only the browsers' push services", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://fcm.googleapis.com.evil.test/x", "https://evilpush.apple.com/x", "nonsense"])
      expect(isPushEndpoint(bad), bad).toBe(false);
  });
  it("checks a subscription", () => {
    const keys = { p256dh: "a", auth: "b" };
    expect(subscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/x", keys }).success).toBe(true);
    expect(subscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/x" }).success).toBe(false);
  });
  it("knows a dead subscription", () => {
    expect([404, 410, 429, undefined].map(isGone)).toEqual([true, true, false, false]);
  });
});
