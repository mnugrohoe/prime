import { describe, expect, it } from "vitest";
import { readChange } from "./assistant.correct";
import { groupNamed, readMessage, routeMessage, type ReaderContext } from "./assistant.reader";
import { readTransfer } from "./assistant.transfer";
import { isCorrection } from "./assistant.words";

// Lines from the owner's chat on 2026-12-17 (numbers changed), against the household's real names.

const account = (name: string) => ({ appId: name, name, active: true });
const category = (name: string, keywords: string[], type = "EXPENSE", group = false, parent?: string) => ({
  appId: name,
  name,
  fullName: parent ? `${parent} › ${name}` : name,
  type,
  active: true,
  keywords,
  group,
});
const context: ReaderContext = {
  today: new Date("2026-12-17T00:00:00Z"),
  accounts: ["BCA", "BIBIT - Tabungan I", "BIBIT - Tabungan II", "Cash Istri", "Cash Suami", "CIMB", "Mandiri", "Mandiri CC"].map(account),
  categories: [
    category("Bonus & Allowances", ["bonus", "thr"], "INCOME"),
    category("Ride-hailing & Transit", ["grab", "gojek"]),
    category("Transportation", [], "EXPENSE", true),
    category("Fuel", ["bensin"], "EXPENSE", false, "Transportation"),
    category("Parking & Tolls", ["parkir"], "EXPENSE", false, "Transportation"),
  ],
  learned: {},
};

describe("the owner's chat, 2026-12-17", () => {
  it("hears 'bukan X tapi Y' as a correction of the amount", () => {
    expect(isCorrection("bukan 2jt tapi 2750000")).toBe(true);
    expect(readChange("bukan 2jt tapi 2750000", context)).toEqual({ amount: 2_750_000 });
  });

  it("hears 'kategorinya X' as a correction", () => {
    for (const text of ["kategorinya ride", "kategori nya ride"]) expect(isCorrection(text), text).toBe(true);
    expect(readChange("kategori nya ride", context)).toMatchObject({ category: { name: "Ride-hailing & Transit" } });
  });

  it("reads '2jt 750' as two million seven hundred fifty thousand", () => {
    expect(readMessage("bonus 2jt 750 ke cash istri", context).amount).toEqual({ kind: "one", value: 2_750_000 });
  });

  it("sends 'tf ke mandiri suami' to Mandiri, the person's word naming whose", () => {
    const t = readTransfer("Tf ke mandiri suami dari CIMB 500k", context);
    expect(t?.draft.transfer?.to?.name).toBe("Mandiri");
    expect(t?.draft.account?.name).toBe("CIMB");
  });

  it("finds a group by its Indonesian name", () => {
    expect(groupNamed("lihat transportasi ada apa aja", context)?.name).toBe("Transportation");
  });

  it("answers 'cek tabungan' with the balances", () => {
    const route = routeMessage("cek tabungan", context);
    expect(route?.kind === "tool" ? route.tool : null).toBe("get_balances");
  });
});
