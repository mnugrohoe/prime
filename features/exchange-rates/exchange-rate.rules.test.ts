import { describe, expect, it } from "vitest";
import { parseRate, rateUrl } from "./exchange-rate.rules";

describe("exchange rate rules", () => {
  it("asks Frankfurter v2 for one pair", () => expect(rateUrl("USD")).toBe("https://api.frankfurter.dev/v2/rate/usd/idr"));
  it("reads the rate of the asked pair", () =>
    expect(parseRate({ date: "2026-12-06", base: "USD", quote: "IDR", rate: 18400 }, "USD")).toEqual({ rate: 18400, date: "2026-12-06" }));
  it("refuses another pair, a missing or a zero rate", () => {
    expect(parseRate({ base: "EUR", quote: "IDR", rate: 1 }, "USD")).toEqual({ error: "another pair" });
    expect(parseRate({ base: "USD", quote: "IDR" }, "USD")).toEqual({ error: "no rate" });
    expect(parseRate({ base: "USD", quote: "IDR", rate: 0 }, "USD")).toEqual({ error: "no rate" });
    expect(parseRate("oops", "USD")).toEqual({ error: "not JSON" });
  });
});
