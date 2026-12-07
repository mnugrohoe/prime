import { describe, expect, it } from "vitest";
import { isSheetsQuota } from "./sheets-usage.rules";

describe("isSheetsQuota", () => {
  it("knows gsheet-orm's 429 by its message or its cause", () => {
    expect(isSheetsQuota(new Error("Google Sheets API error (429): Quota exceeded for quota metric 'Read requests'"))).toBe(true);
    expect(isSheetsQuota(new Error("wrapped", { cause: { response: { status: 429 } } }))).toBe(true);
  });
  it("leaves other failures alone", () => {
    expect(isSheetsQuota(new Error("Google Sheets API error (403): The caller does not have permission"))).toBe(false);
    expect(isSheetsQuota(new Error("Google Sheets did not answer in time"))).toBe(false);
    expect(isSheetsQuota(null)).toBe(false);
  });
});
