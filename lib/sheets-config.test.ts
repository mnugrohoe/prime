import { describe, expect, it, vi } from "vitest";

// sheets-config reads Supabase; only its pure parts are tested here.
vi.mock("server-only", () => ({}));
vi.mock("./app-settings", () => ({ readAppSettings: vi.fn() }));

const { defaultSpreadsheetId, sheetsProblems } = await import("./sheets-config");
const { looksLikeSpreadsheet, spreadsheetIdFrom, spreadsheetUrl } = await import("./sheets-link");

const id = (n: number) => `spreadsheet-id-number-${n}`.padEnd(30, "x");
const shard = (n: number, from: number, to: number | null) => ({ spreadsheetId: id(n), years: [from, to] as [number, number | null], label: String(from) });

describe("sheetsProblems", () => {
  it("accepts the production layout: a closed year, then an open one", () =>
    expect(sheetsProblems({ spreadsheetId: null, shards: [shard(1, 2025, 2025), shard(2, 2026, null)] })).toEqual([]));
  it("needs at least one spreadsheet", () => expect(sheetsProblems({ spreadsheetId: null, shards: [] })).toEqual([{ kind: "EMPTY" }]));
  it("finds reversed years, overlaps, an open shard not last and a reused file", () => {
    expect(sheetsProblems({ spreadsheetId: null, shards: [shard(1, 2026, 2025)] })).toEqual([{ kind: "YEARS_REVERSED", index: 0 }]);
    expect(sheetsProblems({ spreadsheetId: null, shards: [shard(1, 2024, 2026), shard(2, 2026, null)] })).toEqual([
      { kind: "YEARS_OVERLAP", index: 1, other: 0 },
    ]);
    // an open-ended year with a later year after it (which also overlaps it)
    expect(sheetsProblems({ spreadsheetId: null, shards: [shard(1, 2024, null), shard(2, 2025, 2025)] })).toContainEqual({
      kind: "OPEN_NOT_LAST",
      index: 0,
    });
    expect(sheetsProblems({ spreadsheetId: null, shards: [shard(1, 2024, 2024), shard(1, 2025, null)] })).toEqual([
      { kind: "DUPLICATE_ID", index: 1, other: 0 },
    ]);
  });
});

describe("defaultSpreadsheetId", () => {
  it("prefers the main spreadsheet, else the open-ended year", () => {
    expect(defaultSpreadsheetId({ spreadsheetId: "main", shards: [shard(2, 2026, null)] })).toBe("main");
    expect(defaultSpreadsheetId({ spreadsheetId: null, shards: [shard(2, 2026, null), shard(1, 2025, 2025)] })).toBe(id(2));
  });
});

describe("spreadsheet links", () => {
  const link = "https://docs.google.com/spreadsheets/d/1AbC_def-123456789012345/edit#gid=0";
  it("takes the id from a link or the id itself", () => {
    expect(spreadsheetIdFrom(link)).toBe("1AbC_def-123456789012345");
    expect(spreadsheetIdFrom(" 1AbC_def-123456789012345 ")).toBe("1AbC_def-123456789012345");
  });
  it("knows what looks like a spreadsheet", () => {
    expect(looksLikeSpreadsheet(link)).toBe(true);
    expect(looksLikeSpreadsheet("hello")).toBe(false);
  });
  it("builds the link back", () =>
    expect(spreadsheetUrl("1AbC_def-123456789012345")).toBe("https://docs.google.com/spreadsheets/d/1AbC_def-123456789012345/edit"));
});
