import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { Listing, type ChatText } from "./chat-reply";

// A data answer shows five rows and opens the rest it kept on a tap (2026-12-18: "and N more" could not open).
const t = en.chat as unknown as ChatText;
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `r${i}`, cells: [`Row ${i + 1}`, String(i)] }));
const bodyRows = () => screen.getAllByRole("row").length - 1;

describe("Listing", () => {
  it("shows five rows and opens the rest", () => {
    render(<Listing head={["Name", "Value"]} align={[null, "right"]} rows={rows(8)} t={t} />);
    expect(bodyRows()).toBe(5);
    const button = screen.getByRole("button", { name: "Show 3 more" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(bodyRows()).toBe(8);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(bodyRows()).toBe(5);
  });

  it("has nothing to open with five rows or fewer", () => {
    render(<Listing head={["Name", "Value"]} align={[null, "right"]} rows={rows(5)} t={t} />);
    expect(bodyRows()).toBe(5);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps the count of rows it never had as text", () => {
    // an answer stored before the chat kept more: five rows and the count
    render(<Listing head={["Name", "Value"]} align={[null, "right"]} rows={rows(5)} more={4} t={t} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("and 4 more")).toBeTruthy();
  });
});
