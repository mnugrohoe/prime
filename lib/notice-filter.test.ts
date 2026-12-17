import { describe, expect, it } from "vitest";
import { MAX_FAILED_ATTEMPTS } from "@/features/auth/auth.rules";
import { WRONG_PASSWORD_LIMIT, withoutAdminLock } from "./notice-filter";

describe("withoutAdminLock", () => {
  it("uses the same limit as the login rules", () => expect(WRONG_PASSWORD_LIMIT).toBe(MAX_FAILED_ATTEMPTS));
  it("lets an open login and a lock from wrong passwords through", () =>
    expect(withoutAdminLock.OR).toEqual([{ locked_at: null }, { failed_attempts: { gte: MAX_FAILED_ATTEMPTS } }]));
});
