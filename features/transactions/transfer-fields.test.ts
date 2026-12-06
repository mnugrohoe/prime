import { describe, expect, it } from "vitest";
import type { Currency } from "@/lib/domain";
import { effectiveTransfer, isMirrored, transferCheck, type FeeLine, type MoneyLine } from "./transfer-fields";

// The form's own check of a transfer (errors before the server). `usd` is the only dollar account.
const currencyOf = (id: string | null): Currency | undefined => (id === null ? undefined : id === "usd" ? "USD" : "IDR");
let key = 0;
const line = (accountAppId: string | null, amount: number | null): MoneyLine => ({ key: ++key, accountAppId, amount });
const fee = (accountAppId: string | null, amount: number | null, categoryAppId: string | null): FeeLine => ({
  key: ++key,
  accountAppId,
  amount,
  categoryAppId,
  description: "",
});

describe("mirroring", () => {
  it("one to one in one currency takes the From amount", () => {
    const from = [line("bca", 50000)];
    const to = [line("bri", null)];
    expect(isMirrored(from, to, currencyOf)).toBe(true);
    expect(effectiveTransfer(from, to, currencyOf).to[0]!.amount).toBe(50000);
  });
  it("two currencies or several lines do not mirror", () => {
    expect(isMirrored([line("bca", 1)], [line("usd", 1)], currencyOf)).toBe(false);
    expect(isMirrored([line("bca", 1)], [line("bri", 1), line("cash", 1)], currencyOf)).toBe(false);
  });
});

describe("transferCheck", () => {
  it("passes a balanced one-to-many transfer with a fee", () => {
    const check = transferCheck(
      [line("mandiri", 370000)],
      [line("bri", 100000), line("cash", 170000), line("bca", 100000)],
      [fee("mandiri", 2500, "admin")],
      currencyOf,
    );
    expect(check.issues).toEqual({});
    expect(check.balance).toBe("match");
    expect(check.feeTotal).toBe(2500);
  });
  it("says by how much the sides differ, at once", () => {
    const check = transferCheck([line("mandiri", 370000)], [line("bri", 100000), line("cash", 100000)], [], currencyOf);
    expect(check.balance).toBe("less");
    expect(check.issues.transfer).toBe("unbalanced");
    expect(check.live.has("transfer")).toBe(true);
  });
  it("flags an account on both sides, or twice on one side, at once", () => {
    const both = transferCheck([line("bca", 10)], [line("bca", 5), line("bri", 5)], [], currencyOf);
    expect(Object.entries(both.issues).find(([k]) => k.endsWith(".account"))?.[1]).toBe("inFrom");
    const twice = transferCheck([line("bca", 10)], [line("bri", 5), line("bri", 5)], [], currencyOf);
    expect(Object.values(twice.issues)).toContain("twice");
    expect(twice.live.size).toBeGreaterThan(0);
  });
  // From: no account, no amount; To: mirrors the empty amount; fee: no account, no category, amount 0
  it("asks for empty fields only after Save (not live)", () => {
    const check = transferCheck([line(null, null)], [line("bri", null)], [fee(null, 0, null)], currencyOf);
    expect(Object.values(check.issues).sort()).toEqual(["amount", "amount", "amount", "pickAccount", "pickAccount", "pickCategory"]);
    expect(check.live.size).toBe(0);
    expect(check.balance).toBe("incomplete");
  });
  it("allows two currencies only one to one", () => {
    expect(transferCheck([line("bca", 1600000)], [line("usd", 100)], [], currencyOf).issues).toEqual({});
    const many = transferCheck([line("bca", 1600000)], [line("usd", 50), line("bri", 800000)], [], currencyOf);
    expect(many.issues.transfer).toBe("currencies");
    expect(many.balance).toBe("rate");
  });
});
