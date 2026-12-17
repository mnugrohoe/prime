import { describe, expect, it } from "vitest";
import { newAppId } from "@/lib/id";
import { recurringInputSchema } from "./recurring.schema";

const input = (startDate: string) => ({
  name: "Internet",
  amount: 350000,
  categoryAppId: newAppId(),
  accountAppId: newAppId(),
  type: "DAILY",
  startDate,
});

describe("recurringInputSchema dates", () => {
  it("takes a start date within 1990 to 2100", () => {
    expect(recurringInputSchema.safeParse(input("2026-01-05")).success).toBe(true);
    expect(recurringInputSchema.safeParse(input("1990-01-01")).success).toBe(true);
  });
  it("refuses a start date far in the past or future", () => {
    expect(recurringInputSchema.safeParse(input("0100-01-01")).success).toBe(false);
    expect(recurringInputSchema.safeParse(input("9999-12-31")).success).toBe(false);
  });
});
