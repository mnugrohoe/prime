import { describe, expect, it } from "vitest";
import { nextOccurrence, groupDates } from "./important-date.rules";

const day = (iso: string) => new Date(iso);
const next = (date: string, today: string, everyYears = 1, repeat: "NONE" | "YEARLY" = "YEARLY") =>
  nextOccurrence({ date: day(date), repeat, everyYears }, day(today))?.toISOString().slice(0, 10) ?? null;

describe("nextOccurrence", () => {
  it("keeps a date still to come and drops a one-off that passed", () => {
    expect(next("2027-03-14", "2026-12-16")).toBe("2027-03-14");
    expect(next("2026-03-14", "2026-12-16", 1, "NONE")).toBeNull();
  });
  it("moves a yearly date to the next year it has not passed", () => {
    expect(next("1990-02-14", "2026-12-16")).toBe("2027-02-14");
    expect(next("1990-12-16", "2026-12-16")).toBe("2026-12-16");
  });
  it("counts every N years from the first date", () => {
    expect(next("2021-08-01", "2026-12-16", 5)).toBe("2031-08-01");
    expect(next("2026-08-01", "2026-12-16", 5)).toBe("2031-08-01");
  });
  it("puts 29 February on the 28th in other years", () => {
    expect(next("2024-02-29", "2026-01-01")).toBe("2026-02-28");
    expect(next("2024-02-29", "2028-01-01")).toBe("2028-02-29");
  });

  it("cuts dates into urgency sections, the passed and switched-off last", () => {
    const row = (id: string, next: string | null, active = true) => ({ id, next, active });
    const rows = [row("far", "2027-03-01"), row("soon", "2026-12-24"), row("now", "2026-12-19"), row("gone", null), row("off", "2026-12-20", false)];
    expect(groupDates(rows, "2026-12-19").map((g) => [g.key, g.rows.map((r) => r.id)])).toEqual([
      ["today", ["now"]],
      ["week", ["soon"]],
      ["later", ["far"]],
      ["passed", ["gone"]],
      ["off", ["off"]],
    ]);
  });
});
