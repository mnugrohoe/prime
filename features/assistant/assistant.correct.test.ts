import { describe, expect, it } from "vitest";
import { readChange, targetOf } from "./assistant.correct";
import type { ReaderContext } from "./assistant.reader";
import { isCorrection } from "./assistant.words";

const context: ReaderContext = {
  today: new Date("2026-12-16T00:00:00Z"),
  accounts: [{ appId: "gp", name: "Gopay", active: true }, { appId: "cimb", name: "CIMB", active: true }],
  categories: [{ appId: "food", name: "Dining", fullName: "Dining", type: "EXPENSE", active: true, keywords: ["makan", "kopi"], group: false }],
  learned: {},
};

describe("readChange", () => {
  it("changes only what the line says", () => {
    expect(readChange("salah, harusnya 30rb", context)).toEqual({ amount: 30_000 });
    expect(readChange("ganti akun ke gopay", context)).toEqual({ account: { appId: "gp", name: "Gopay" } });
    expect(readChange("ganti kategori jadi makan", context)).toEqual({ category: { appId: "food", name: "Dining" } });
    expect(readChange("ganti tanggal jadi kemarin", context)).toEqual({ date: "2026-12-15" });
    expect(readChange("ganti ke cimb", context)).toEqual({ account: { appId: "cimb", name: "CIMB" } });
    expect(readChange("salah", context)).toBeNull();
  });
  it("knows a correction from a purchase", () => {
    for (const text of ["ganti ke gopay", "ganti nominal kopi jadi 30rb", "koreksi 30rb"]) expect(isCorrection(text)).toBe(true);
    for (const text of ["ganti oli 350rb", "ganti uang ke budi 100rb"]) expect(isCorrection(text)).toBe(false);
  });
});

describe("targetOf", () => {
  const item = (appId: string, description: string, group = appId) => ({ appId, description, category: "Dining", group });
  it("takes the named entry however far back, else the latest", () => {
    const saved = [item("1", "kopi susu"), item("2", "roti"), item("3", "bensin")];
    expect(targetOf("ganti nominal kopi jadi 30rb", saved)).toMatchObject({ appId: "1" });
    expect(targetOf("salah harusnya 30rb", saved)).toMatchObject({ appId: "3" });
    expect(targetOf("salah", [])).toBeNull();
  });
  it("does not take the new value or the correction's own words for the entry's name", () => {
    const saved = [item("1", "topup gopay"), item("2", "ganti oli"), item("3", "kopi")];
    expect(targetOf("ganti akun ke gopay", saved, { account: { appId: "gp", name: "Gopay" } })).toMatchObject({ appId: "3" });
    expect(targetOf("salah harusnya gopay", saved, { account: { appId: "gp", name: "Gopay" } })).toMatchObject({ appId: "3" });
    expect(targetOf("ganti nominal jadi 50rb", saved, { amount: 50_000 })).toMatchObject({ appId: "3" });
  });
  it("does not guess between items saved together", () => {
    const saved = [item("1", "kopi", "g"), item("2", "roti", "g")];
    expect(targetOf("salah harusnya 30rb", saved)).toBe("which");
    expect(targetOf("harusnya roti 30rb", saved)).toMatchObject({ appId: "2" });
  });
});
