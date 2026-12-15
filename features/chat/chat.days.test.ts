import { describe, expect, it } from "vitest";
import { dayKey, dayLabel, previousDay, startOfDay, timeLabel } from "./chat.days";

describe("chat days", () => {
  it("reads the day and time in the member's zone", () => {
    // 2026-12-15 18:30 UTC is already the 16th in Jakarta (UTC+7)
    expect(dayKey("2026-12-15T18:30:00Z", "Asia/Jakarta")).toBe("2026-12-16");
    expect(dayKey("2026-12-15T18:30:00Z", "UTC")).toBe("2026-12-15");
    expect(timeLabel("2026-12-15T18:30:00Z", "Asia/Jakarta", "en-GB")).toBe("01:30");
  });
  it("finds the instant a day starts", () => {
    expect(startOfDay("2026-12-16", "Asia/Jakarta").toISOString()).toBe("2026-12-15T17:00:00.000Z");
    expect(startOfDay("2026-12-16", "UTC").toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(startOfDay("2026-12-16", "America/New_York").toISOString()).toBe("2026-12-16T05:00:00.000Z");
  });
  it("writes a day and steps back one", () => {
    expect(dayLabel("2026-12-05", "en-GB")).toBe("5 Dec 2026");
    expect(previousDay("2026-03-01")).toBe("2026-02-28");
  });
});
