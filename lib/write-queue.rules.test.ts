import { describe, expect, it } from "vitest";
import { afterFailure, isPermanentWriteError, MAX_WRITE_TRIES } from "./write-queue.rules";

describe("isPermanentWriteError", () => {
  it("sends broken rules back to the person who saved", () => {
    expect(isPermanentWriteError({ code: "VALIDATION", message: "x" })).toBe(true);
    expect(isPermanentWriteError({ code: "UNIQUE", message: "x" })).toBe(true);
    expect(isPermanentWriteError({ code: "P2002", message: "unique" })).toBe(true);
    expect(isPermanentWriteError({ code: "P2003", message: "foreign key" })).toBe(true);
    expect(isPermanentWriteError({ name: "PrismaClientValidationError", message: "Invalid value for argument" })).toBe(true);
  });
  it("keeps what passes with time for a replay", () => {
    expect(isPermanentWriteError(new Error("Connection terminated unexpectedly"))).toBe(false);
    expect(isPermanentWriteError({ code: "P1001", message: "Can't reach database server" })).toBe(false);
    expect(isPermanentWriteError({ code: "P2024", message: "pool timeout" })).toBe(false);
    expect(isPermanentWriteError({ code: "P2034", message: "write conflict" })).toBe(false);
    expect(isPermanentWriteError({ code: "ECONNRESET" })).toBe(false);
    expect(isPermanentWriteError(null)).toBe(false);
  });
});

describe("afterFailure", () => {
  it("counts tries and gives up at the limit", () => {
    expect(afterFailure(0, false)).toEqual({ tries: 1, gaveUp: false });
    expect(afterFailure(MAX_WRITE_TRIES - 1, false)).toEqual({ tries: MAX_WRITE_TRIES, gaveUp: true });
  });
  it("gives up at once on a write that can never pass", () => {
    expect(afterFailure(0, true)).toEqual({ tries: MAX_WRITE_TRIES, gaveUp: true });
  });
});
