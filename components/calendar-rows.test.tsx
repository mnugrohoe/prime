import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { DateField } from "./date-field";
import { MonthCalendar } from "./month-calendar";

// A month has 4 to 6 weeks. Every calendar draws 6 rows, so changing month never moves what is around
// it (owner 2026-12-15: the desktop picker jumped under the month arrows). February 2027 starts on a
// Monday and needs only 4.

describe("calendars keep one height", () => {
  it("the date picker shows 6 weeks for a 4-week month", async () => {
    render(<DateField id="d" aria-label="Date" value="2027-02-10" onChange={() => {}} locale="en-GB" common={en.common} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Date" }));
    const grid = (await screen.findAllByRole("grid", undefined, { timeout: 15_000 }))[0]!;
    expect(grid.querySelectorAll("tbody tr")).toHaveLength(6);
  }, 30_000);

  it("the month calendar has 42 cells", () => {
    const text = { prevMonth: "p", nextMonth: "n", thisMonth: "t", emptyDay: "e" } as React.ComponentProps<typeof MonthCalendar>["text"];
    const { container } = render(<MonthCalendar month="2027-02" onMonth={() => {}} today="2027-02-10" events={[]} locale="en-GB" text={text} />);
    // 7 weekday headings, then the days and blanks
    expect(container.querySelector(".grid-cols-7")!.children.length - 1).toBe(42);
  });
});
