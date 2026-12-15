import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "./chat-markdown";

describe("Markdown", () => {
  it("draws a table, a list, bold text and a code block", () => {
    render(<Markdown labels={{ copy: "Copy", copied: "Copied" }} source={"**Hi**\n\n| A | B |\n|---|--:|\n| 1 | 2 |\n\n- one\n- two\n\n```ts\nconst a = 1;\n```"} />);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Hi").tagName).toBe("STRONG");
    expect(screen.getByText("const a = 1;")).toBeTruthy();
  });
  it("never makes a script link or an element out of model text", () => {
    const { container } = render(<Markdown labels={{ copy: "Copy", copied: "Copied" }} source={"[x](javascript:alert(1)) <script>alert(1)</script>"} />);
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
  });
});
