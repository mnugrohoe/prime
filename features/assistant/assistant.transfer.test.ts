import { describe, expect, it } from "vitest";
import { nextGap } from "./assistant.draft";
import type { ReaderContext } from "./assistant.reader";
import { readTransfer } from "./assistant.transfer";

const context: ReaderContext = {
  today: new Date("2026-12-16T00:00:00Z"),
  accounts: [
    { appId: "cimb", name: "CIMB", active: true },
    { appId: "ms", name: "Mandiri Suami", active: true },
    { appId: "mi", name: "Mandiri Istri", active: true },
    { appId: "gp", name: "Gopay", active: true },
  ],
  categories: [],
  learned: {},
};

describe("readTransfer", () => {
  it("reads both sides in either order", () => {
    for (const text of ["Tf ke mandiri suami dari CIMB 999k", "transfer 999k dari cimb ke mandiri suami", "pindah cimb ke mandiri suami 999rb"]) {
      expect(readTransfer(text, context)?.draft).toMatchObject({ amount: 999_000, account: { appId: "cimb" }, transfer: { to: { appId: "ms" } } });
    }
  });
  it("reads a top-up of an own account", () => {
    expect(readTransfer("topup gopay dari cimb 50rb", context)?.draft).toMatchObject({ account: { appId: "cimb" }, transfer: { to: { appId: "gp" } } });
  });
  it("asks which destination when the name fits two, and for the source when none is said", () => {
    expect(readTransfer("tf ke mandiri 100rb dari cimb", context)).toMatchObject({ draft: { transfer: { to: null } }, toOptions: [{ appId: "ms" }, { appId: "mi" }] });
    const draft = readTransfer("tf ke mandiri suami 100rb", context)!.draft;
    expect(nextGap(draft)).toBe("account");
  });
  it("leaves a payment to someone else, and a plain purchase, to the expense rules", () => {
    expect(readTransfer("tf ke ibu 100rb dari cimb", context)).toBeNull();
    expect(readTransfer("topup ovo 50rb pake cimb", context)).toBeNull();
    expect(readTransfer("kopi 25rb cimb", context)).toBeNull();
  });
});
