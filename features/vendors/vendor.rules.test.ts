import { describe, expect, it } from "vitest";
import { telHref } from "./vendor.rules";

describe("telHref", () => {
  it("keeps the digits and a leading plus", () => {
    expect(telHref("+62 812-3456 7890")).toBe("tel:+6281234567890");
    expect(telHref("(021) 555 1234")).toBe("tel:0215551234");
  });
  it("gives nothing for a blank or a number with no digits", () => {
    expect(telHref("")).toBeNull();
    expect(telHref(null)).toBeNull();
    expect(telHref("n/a")).toBeNull();
  });
});
