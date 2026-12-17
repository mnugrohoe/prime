import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { DateRangeField } from "./date-range-field";
import type { DayRange } from "./date-range.rules";

// The shared date range field (DESIGN.md §9): words on the field, picks wait for Apply, the empty choice
// by name, and focus on the hint when it opens. Layout and the phone drawer are in e2e/date-range.spec.ts.

function setup(value: DayRange | null = null, clearLabel?: string) {
  const onChange = vi.fn();
  render(
    <DateRangeField
      id="period"
      aria-label="Period"
      value={value}
      onChange={onChange}
      locale="en-GB"
      text={en.common.dateRange}
      cancelText={en.common.cancel}
      periods={["month", "day", "quarter", "year"]}
      minYear={2025}
      maxYear={2026}
      clearLabel={clearLabel}
    />,
  );
  return { onChange, user: userEvent.setup() };
}

/** The selector loads on first open (next/dynamic), so wait for its tabs. */
async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Period" }));
  await screen.findByRole("tab", { name: "Month" }, { timeout: 20_000 });
}

// the first opening loads the selector, and the day test taps many times: more than the default 5 s on a slow machine
const SLOW = 20_000;

describe("DateRangeField", () => {
  it("names the range in words, and the empty choice when there is none", () => {
    setup({ from: "2026-11-01", to: "2026-11-30" });
    expect(screen.getByRole("button", { name: "Period" }).textContent).toContain("November 2026");
    cleanup();
    setup(null, "All time");
    expect(screen.getByRole("button", { name: "Period" }).textContent).toContain("All time");
  });

  it("applies one month picked alone, and only on Apply", async () => {
    const { onChange, user } = setup(null, "All time");
    await open(user);
    await user.click(screen.getByRole("button", { name: "Nov 2026" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("November 2026", { selector: "[data-range-draft]" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-11-01", to: "2026-11-30" });
  }, SLOW);

  it("applies a range of months in order, whichever end is picked first", async () => {
    const { onChange, user } = setup();
    await open(user);
    await user.click(screen.getByRole("button", { name: "Mar 2026" }));
    await user.click(screen.getByRole("button", { name: "Jan 2026" }));
    expect(screen.getByRole("button", { name: "Feb 2026" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-01-01", to: "2026-03-31" });
  });

  it("clears both months on a third pick", async () => {
    const { user } = setup();
    await open(user);
    for (const name of ["Jan 2026", "Mar 2026", "May 2026"]) await user.click(screen.getByRole("button", { name }));
    for (const name of ["Jan 2026", "Feb 2026", "Mar 2026", "May 2026"])
      expect(screen.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("false");
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  }, SLOW);

  it("changes nothing on Cancel, and clears with the named empty choice", async () => {
    const { onChange, user } = setup({ from: "2026-11-01", to: "2026-11-30" }, "All time");
    await open(user);
    await user.click(screen.getByRole("button", { name: "Dec 2026" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).not.toHaveBeenCalled();
    await open(user);
    await user.click(screen.getByRole("button", { name: "All time" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("keeps Apply off until something is picked", async () => {
    const { user } = setup();
    await open(user);
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens with focus on the hint, so Enter at once changes nothing", async () => {
    const { user } = setup({ from: "2026-11-01", to: "2026-11-30" }, "All time");
    await open(user);
    await waitFor(() => expect(document.activeElement?.textContent).toBe(en.common.dateRange.hint));
  });
  it("takes days in the order tapped, and shows only each month's own days", async () => {
    const { onChange, user } = setup();
    await open(user);
    await user.click(screen.getByRole("tab", { name: "Day" }));
    // an empty field opens on last month and this one: work in last month
    await screen.findAllByRole("grid", {}, { timeout: 20_000 });
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const dayButtons = () => within(screen.getAllByRole("grid")[0]).getAllByRole("button");
    expect(dayButtons()).toHaveLength(days);
    // a real click: pointer down, up, then click on the same button (a grid rebuilt on press lost it)
    const tap = (n: number) => user.click(dayButtons().find((b) => b.textContent === String(n))!);
    const iso = (n: number) => `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`;

    // end first, then the start
    await tap(20);
    await tap(5);
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: iso(5), to: iso(20) });

    // a third tap clears both ends; the next two set them again
    await open(user);
    await user.click(screen.getByRole("tab", { name: "Day" }));
    await tap(3);
    await tap(12);
    await tap(8);
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
    await tap(8);
    await tap(10);
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: iso(8), to: iso(10) });
  }, SLOW);
});
