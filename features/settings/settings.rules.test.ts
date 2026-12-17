import { describe, expect, it } from "vitest";
import { alertsSchema, emailChanges, emailSenderSchema, isTimeZone, passwordSchema, profileSchema } from "./settings.rules";

describe("profile", () => {
  it("accepts a real time zone and one of the two number formats", () => {
    const ok = profileSchema.safeParse({ displayName: " Rivi ", timezone: "Asia/Jakarta", locale: "id", numberFormat: "id" });
    expect(ok.success && ok.data.displayName).toBe("Rivi");
    expect(profileSchema.safeParse({ displayName: "R", timezone: "Mars/Base", locale: "id", numberFormat: "id" }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: "R", timezone: "Asia/Jakarta", locale: "id", numberFormat: "fr" }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: "  ", timezone: "Asia/Jakarta", locale: "id", numberFormat: "id" }).success).toBe(false);
  });

  it("knows a time zone", () => {
    expect(isTimeZone("Asia/Jakarta")).toBe(true);
    expect(isTimeZone("Nowhere/Town")).toBe(false);
  });
});

describe("alerts", () => {
  it("needs an address before email alerts can be on", () => {
    expect(alertsSchema.safeParse({ email: "", receiveEmail: "on" }).success).toBe(false);
    const ok = alertsSchema.safeParse({ email: " Me@Example.com ", receiveEmail: "on" });
    expect(ok.success && ok.data).toMatchObject({ email: "me@example.com", receiveEmail: true, receivePush: false });
  });

  it("reads an empty address as none", () => {
    const ok = alertsSchema.safeParse({ email: "  " });
    expect(ok.success && ok.data.email).toBeNull();
  });
});

describe("password change", () => {
  it("needs 8 characters and a matching confirmation", () => {
    expect(passwordSchema.safeParse({ current: "x", next: "short", confirm: "short" }).success).toBe(false);
    expect(passwordSchema.safeParse({ current: "x", next: "long enough", confirm: "long enougH" }).success).toBe(false);
    expect(passwordSchema.safeParse({ current: "x", next: "long enough", confirm: "long enough" }).success).toBe(true);
  });
});

describe("email sender", () => {
  it("needs an address when sending is on", () => {
    expect(emailSenderSchema.safeParse({ enabled: "on", address: "", name: "Prime" }).success).toBe(false);
    expect(emailSenderSchema.safeParse({ enabled: false, address: "", name: "Prime" }).success).toBe(true);
  });
});

describe("email sender address", () => {
  it("trims spaces around a pasted address", () => {
    const ok = emailSenderSchema.safeParse({ enabled: "on", address: " Bot@Example.com ", name: "Prime" });
    expect(ok.success && ok.data.address).toBe("bot@example.com");
  });
});

describe("emailChanges", () => {
  it("ignores case and spaces", () => expect(emailChanges("Eko@Example.com", " eko@example.com ")).toBe(false));
  it("sees a new, changed or removed address", () => {
    expect(emailChanges(null, "a@example.com")).toBe(true);
    expect(emailChanges("a@example.com", "b@example.com")).toBe(true);
    expect(emailChanges("a@example.com", null)).toBe(true);
    expect(emailChanges(null, null)).toBe(false);
  });
});
