import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SenText, splitSen } from "./money";

describe("splitSen", () => {
  it("raises the sen of an Indonesian-format amount and leaves thousands alone", () => {
    expect(splitSen("Rp 117.276,24 of Rp 3.000.000", "id")).toEqual([{ text: "Rp 117.276" }, { sen: "24", mark: "," }, { text: " of Rp 3.000.000" }]);
  });
  it("raises the sen of an English-format amount", () => {
    expect(splitSen("$1,200.50 left", "en")).toEqual([{ text: "$1,200" }, { sen: "50", mark: "." }, { text: " left" }]);
    expect(splitSen("Rp 1,250,000", "en")).toEqual([{ text: "Rp 1,250,000" }]);
  });
  it("handles several amounts and none", () => {
    expect(splitSen("Rp 1,05 · Rp 2,10", "id").filter((p) => "sen" in p)).toHaveLength(2);
    expect(splitSen("no amount, 12,5%", "id")).toEqual([{ text: "no amount, 12,5%" }]);
    expect(splitSen("", "id")).toEqual([]);
  });
  it("needs exactly two digits", () => {
    expect(splitSen("Rp 10,123", "id")).toEqual([{ text: "Rp 10,123" }]);
    expect(splitSen("Rp 10,5", "id")).toEqual([{ text: "Rp 10,5" }]);
  });
});

describe("SenText", () => {
  it("draws the sen as superscript and keeps the decimal sign for screen readers", () => {
    const { container } = render(<SenText format="id">{"Rp 117.276,24"}</SenText>);
    expect(container.querySelector("sup")?.textContent).toBe("24");
    expect(container.querySelector(".sr-only")?.textContent).toBe(",");
    expect(container.textContent).toBe("Rp 117.276,24");
  });
});
