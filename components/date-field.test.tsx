import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { DateField } from "./date-field";

// The single date field's month mode (DESIGN.md §9): words on the field, the pick waits for Apply.

describe("DateField, a month", () => {
  it("names the month, and gives back yyyy-MM on Apply", async () => {
    const onChange = vi.fn();
    render(<DateField id="m" aria-label="Start" period="month" value="2026-11" onChange={onChange} locale="en-GB" common={en.common} />);
    const user = userEvent.setup();
    expect(screen.getByRole("button", { name: "Start" }).textContent).toContain("November 2026");
    await user.click(screen.getByRole("button", { name: "Start" }));
    // the calendar loads on first open
    await user.click(await screen.findByRole("button", { name: "Dec 2026" }, { timeout: 15_000 }));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith("2026-12");
  }, 30_000);
});
