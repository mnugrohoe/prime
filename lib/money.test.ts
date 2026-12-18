import { describe, expect, it } from "vitest";
import { evaluateAmount, formatMoney, formatMoneyShort, formatNumberShort, groupTyped, roundMoney, signedAmount, toIdr } from "./money";

describe("signedAmount", () => {
  it("adds income, transfers in and office income", () => {
    expect(signedAmount("INCOME", 100)).toBe(100);
    expect(signedAmount("TRANSFER_IN", 100)).toBe(100);
    expect(signedAmount("OFFICE_INCOME", 100)).toBe(100);
  });
  it("subtracts expenses, transfers out and office expenses", () => {
    expect(signedAmount("EXPENSE", 100)).toBe(-100);
    expect(signedAmount("TRANSFER_OUT", 100)).toBe(-100);
    expect(signedAmount("OFFICE_EXPENSE", 100)).toBe(-100);
  });
});

describe("toIdr", () => {
  it("keeps IDR as it is, whatever the rate", () => expect(toIdr(5000, "IDR", 16000)).toBe(5000));
  it("multiplies other currencies by the rate", () => expect(toIdr(2.5, "USD", 16000)).toBe(40000));
});

describe("roundMoney", () => {
  it("rounds IDR to sen", () => expect(roundMoney(117276.244)).toBe(117276.24));
  it("rounds USD to cents", () => expect(roundMoney(10.005 + 0.0001)).toBe(10.01));
});

describe("formatMoney", () => {
  it("writes IDR with dots and no decimals when there are no sen", () => expect(formatMoney(1250000, "IDR")).toBe("Rp 1.250.000"));
  it("writes the sen of IDR after a comma", () => expect(formatMoney(117276.24, "IDR")).toBe("Rp 117.276,24"));
  it("drops float noise below a sen", () => expect(formatMoney(0.1 + 0.2 + 999999.7, "IDR")).toBe("Rp 1.000.000"));
  it("writes no minus for an amount that rounds to zero", () => expect(formatMoney(-0.001, "IDR")).toBe("Rp 0"));
  it("writes IDR sen with the en format", () => expect(formatMoney(-4305253.76, "IDR", "en")).toBe("-Rp 4,305,253.76"));
  it("writes USD with two decimals in the English format", () =>
    expect(formatMoney(1200.5, "USD", "en")).toBe("$1,200.50"));
  it("puts the minus sign before the currency", () => expect(formatMoney(-5000, "IDR")).toBe("-Rp 5.000"));
});

describe("evaluateAmount", () => {
  it("reads a plain number in both formats", () => {
    expect(evaluateAmount("1.250.000")).toBe(1250000);
    expect(evaluateAmount("1,250,000.50", "en")).toBe(1250000.5);
    expect(evaluateAmount("12,5")).toBe(12.5);
  });
  it("adds and subtracts", () => expect(evaluateAmount("12.500+7.500")).toBe(20000));
  it("multiplies before adding, and follows brackets", () => {
    expect(evaluateAmount("2+3*4")).toBe(14);
    expect(evaluateAmount("(2+3)x4")).toBe(20);
    expect(evaluateAmount("10 × 3")).toBe(30);
    expect(evaluateAmount("100:4")).toBe(25);
  });
  it("allows a leading minus", () => expect(evaluateAmount("-5+10")).toBe(5));
  it("returns null for anything it cannot read", () => {
    expect(evaluateAmount("")).toBeNull();
    expect(evaluateAmount("abc")).toBeNull();
    expect(evaluateAmount("1+")).toBeNull();
    expect(evaluateAmount("(1+2")).toBeNull();
    expect(evaluateAmount("1+2)")).toBeNull();
    expect(evaluateAmount("alert(1)")).toBeNull();
  });
  it("returns null for a division by zero", () => expect(evaluateAmount("5/0")).toBeNull());
});

describe("groupTyped", () => {
  it("groups each number as it is typed", () => {
    expect(groupTyped("1250")).toBe("1.250");
    expect(groupTyped("12500+7500")).toBe("12.500+7.500");
    expect(groupTyped("1.250.0")).toBe("12.500");
    expect(groupTyped("1250000.5", "en")).toBe("1,250,000.5");
  });
  it("keeps the decimal part and a trailing mark as typed", () => {
    expect(groupTyped("12500,")).toBe("12.500,");
    expect(groupTyped("12500,05")).toBe("12.500,05");
    expect(groupTyped("2500.", "en")).toBe("2,500.");
  });
  it("keeps operators, brackets and a leading zero alone", () => {
    expect(groupTyped("(2000+3000)×4")).toBe("(2.000+3.000)×4");
    expect(groupTyped("0")).toBe("0");
    expect(groupTyped("0,5")).toBe("0,5");
    expect(groupTyped("000")).toBe("0");
    expect(groupTyped("")).toBe("");
  });
  it("never changes the value", () => {
    for (const text of ["12500+7500", "1.250.0", "999999,99", "(1000-250)/5"]) expect(evaluateAmount(groupTyped(text))).toBe(evaluateAmount(text));
  });
});

describe("formatMoneyShort", () => {
  it("shortens with the owner's units and the user's decimal sign", () => {
    expect(formatMoneyShort(3_806_225, "IDR", "id", "id-ID")).toBe("Rp 3,8 jt");
    expect(formatMoneyShort(3_806_225, "IDR", "en", "en-GB")).toBe("Rp 3.8 M");
    expect(formatMoneyShort(12_500, "IDR", "id", "id-ID")).toBe("Rp 12 rb");
    expect(formatMoneyShort(1_500_000_000, "IDR", "id", "id-ID")).toBe("Rp 1,5 Mil");
    expect(formatMoneyShort(1_500_000_000, "IDR", "en", "en-GB")).toBe("Rp 1.5 B");
    expect(formatMoneyShort(-250_000, "IDR", "id", "id-ID")).toBe("-Rp 250 rb");
  });
  it("never rounds up past what was spent, and writes small amounts in full", () => {
    expect(formatMoneyShort(1_999_999, "IDR", "id", "id-ID")).toBe("Rp 1,9 jt");
    expect(formatMoneyShort(999, "IDR", "id", "id-ID")).toBe("Rp 999");
    expect(formatMoneyShort(152, "USD", "en", "en-GB")).toBe("$152.00");
  });
  it("counts in the language's own units in Korean, Japanese and Chinese", () => {
    expect(formatMoneyShort(3_806_225, "IDR", "id", "ko-KR")).toBe("Rp 381만");
    expect(formatMoneyShort(1_500_000_000, "IDR", "id", "ja-JP")).toBe("Rp 15億");
  });
});

describe("formatNumberShort", () => {
  it("is the short amount without a currency, for chart labels too (audit N7)", () => {
    expect(formatNumberShort(17_400_000, "en", "en-GB")).toBe("17 M");
    expect(formatNumberShort(3_806_225, "id", "id-ID")).toBe("3,8 jt");
    expect(formatNumberShort(-250_000, "id", "id-ID")).toBe("-250 rb");
    expect(formatNumberShort(950, "id", "id-ID")).toBe("950");
    expect(formatNumberShort(3_806_225, "id", "ko-KR")).toBe("381만");
  });
});
