import { describe, expect, it } from "vitest";
import { afterFailure, isMissingJournal, isPermanentWriteError, MAX_WRITE_TRIES, queuedWriteState } from "./write-queue.rules";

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

describe("isMissingJournal", () => {
  const raw = (code: string) => ({ code: "P2010", meta: { driverAdapterError: { cause: { kind: "postgres", code } } } });
  it("knows a database without migration 0002", () => {
    expect(isMissingJournal({ code: "P2021" })).toBe(true);
    expect(isMissingJournal(raw("42883"))).toBe(true);
    expect(isMissingJournal(raw("42P01"))).toBe(true);
  });
  it("leaves every other failure to be logged", () => {
    expect(isMissingJournal(raw("57014"))).toBe(false);
    expect(isMissingJournal({ code: "P2010" })).toBe(false);
    expect(isMissingJournal({ code: "P1001" })).toBe(false);
    expect(isMissingJournal(new Error("Connection terminated"))).toBe(false);
    expect(isMissingJournal(null)).toBe(false);
  });
});

describe("queuedWriteState", () => {
  const now = new Date("2026-12-09T10:00:00Z");
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  it("tells a save being written from one waiting and one that gave up", () => {
    expect(queuedWriteState(0, ago(1), now)).toBe("applying");
    expect(queuedWriteState(2, ago(6), now)).toBe("waiting");
    expect(queuedWriteState(1, null, now)).toBe("waiting");
    expect(queuedWriteState(MAX_WRITE_TRIES, null, now)).toBe("gaveUp");
  });
});
