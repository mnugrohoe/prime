import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The queue monitor's Refresh and Live (owner 2026-12-09): Live reads the page again every LIVE_SECONDS
// while it is on and the tab is visible, and stops when switched off.

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const { RefreshButton, LIVE_SECONDS } = await import("./refresh-button");

afterEach(() => {
  cleanup();
  refresh.mockClear();
  vi.useRealTimers();
});

describe("RefreshButton", () => {
  it("reads again every few seconds while Live is on", () => {
    vi.useFakeTimers();
    render(<RefreshButton label="Refresh" live="Live" liveHint="Every {seconds} seconds" />);
    act(() => vi.advanceTimersByTime(LIVE_SECONDS * 1000 * 2));
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("switch", { name: "Live" }));
    act(() => vi.advanceTimersByTime(LIVE_SECONDS * 1000 * 2));
    expect(refresh).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("switch", { name: "Live" }));
    act(() => vi.advanceTimersByTime(LIVE_SECONDS * 1000 * 2));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("reads again once on Refresh", () => {
    render(<RefreshButton label="Refresh" live="Live" liveHint="Every {seconds} seconds" />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
