import { describe, expect, it } from "vitest";
import { syncNotice } from "./sync.rules";
import type { SyncRun, SyncStatus } from "./sync.job";

const now = new Date("2026-12-08T08:00:00.000Z");
const run = (over: Partial<SyncRun> = {}): SyncRun => ({
  kind: "sync",
  at: "2026-12-08T00:00:00.000Z",
  ok: true,
  master: "supabase",
  tabs: [],
  pushed: 0,
  failed: [],
  ...over,
});
const status = (over: Partial<SyncStatus> = {}): SyncStatus => ({ master: "supabase", lastRun: run(), waiting: 0, lastError: null, recentErrors: 0, writesWaiting: 0, writesGaveUp: 0, ...over });

describe("syncNotice", () => {
  it("is quiet when the last nightly run went well", () => {
    expect(syncNotice(status(), now)).toBeNull();
    expect(syncNotice(status({ waiting: 3 }), now)).toBeNull(); // waiting without an error is just in flight
  });

  it("asks for the first import while the spreadsheets still hold the data", () => {
    expect(syncNotice(status({ master: "sheets", lastRun: null }), now)).toEqual({ kind: "notImported" });
  });

  it("names the tabs of a failed run, once each", () => {
    const failed = run({ ok: false, failed: [{ tab: "Transaction", reason: "a" }, { tab: "Transaction", reason: "b" }, { tab: "Account", reason: "c" }] });
    expect(syncNotice(status({ lastRun: failed }), now)).toEqual({ kind: "failed", tabs: ["Transaction", "Account"] });
    expect(syncNotice(status({ master: "sheets", lastRun: failed }), now)).toMatchObject({ kind: "failed" });
  });

  it("puts saves that gave up before everything, and keeps saves still waiting quiet", () => {
    expect(syncNotice(status({ writesWaiting: 2, writesGaveUp: 1, recentErrors: 3 }), now)).toEqual({ kind: "writes", gaveUp: 1 });
    // saves still waiting retry by themselves: nothing to say
    expect(syncNotice(status({ writesWaiting: 2 }), now)).toBeNull();
    expect(syncNotice(status({ master: "sheets", writesWaiting: 1 }), now)).toMatchObject({ kind: "notImported" });
  });

  it("puts errors of the last day first", () => {
    expect(syncNotice(status({ recentErrors: 2, waiting: 4, lastError: "Quota" }), now)).toEqual({ kind: "errors", count: 2 });
  });

  it("says when saves are stuck on an error", () => {
    expect(syncNotice(status({ waiting: 4, lastError: "Quota" }), now)).toEqual({ kind: "stuck", count: 4 });
  });

  it("counts the hand deletes it kept", () => {
    const tabs = [
      { tab: "Transaction", pulled: 0, pushed: 0, dropped: 0, dropsSkipped: 2, conflicts: [] },
      { tab: "Account", pulled: 0, pushed: 0, dropped: 0, dropsSkipped: 1, conflicts: [] },
    ];
    expect(syncNotice(status({ lastRun: run({ tabs }) }), now)).toEqual({ kind: "dropsSkipped", count: 3 });
  });

  it("says when the nightly run is late", () => {
    expect(syncNotice(status({ lastRun: run({ at: "2026-12-06T00:00:00.000Z" }) }), now)).toEqual({ kind: "stale", hours: 56 });
    expect(syncNotice(status({ lastRun: run({ at: "2026-12-07T00:00:00.000Z" }) }), now)).toBeNull();
  });
});
