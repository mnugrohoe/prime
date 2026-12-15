import { describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ updateTag: vi.fn(), revalidateTag: vi.fn(), revalidatePath: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => cache);
vi.mock("./app-log", () => ({ recordLog: vi.fn() }));
vi.mock("./sheet-lists", () => ({ copyListsToYearFiles: vi.fn() }));
vi.mock("./data-store", () => ({ dataMaster: vi.fn() }));

const { sheetsChanged, SHEETS_TAG } = await import("./sheets-cache");

describe("sheetsChanged", () => {
  // the midnight job's auto pay saves from a route handler, where updateTag throws
  it("expires the tag the other way where updateTag is not allowed", () => {
    cache.updateTag.mockImplementationOnce(() => {
      throw new Error("updateTag can only be called from within a Server Action");
    });
    expect(() => sheetsChanged()).not.toThrow();
    expect(cache.revalidateTag).toHaveBeenCalledWith(SHEETS_TAG, { expire: 0 });
  });
});
