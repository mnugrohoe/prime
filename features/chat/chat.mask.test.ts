import { describe, expect, it } from "vitest";
import { maskNumbers } from "./chat.mask";

describe("maskNumbers", () => {
  it("hides every number however deep, and keeps units and dates", () => {
    const masked = maskNumbers([
      { at: "2026-12-16T05:25:50.550Z", payload: { author: "member", text: "kopi 25rb tgl 12/12" } },
      { payload: { author: "bot", reply: { kind: "revised", before: { date: "2026-12-16", amount: 240000 }, after: { amount: -30500 }, options: [{ appId: "50000", name: "Rp 50.000" }] } } },
    ]);
    expect(masked).toEqual([
      { at: "2026-12-16T05:25:50.550Z", payload: { author: "member", text: "kopi 99rb tgl 99/99" } },
      { payload: { author: "bot", reply: { kind: "revised", before: { date: "2026-12-16", amount: 999999 }, after: { amount: -99999 }, options: [{ appId: "99999", name: "Rp 99.999" }] } } },
    ]);
    expect(JSON.stringify(masked)).not.toMatch(/240|30500|50\.000/);
  });

  it("hides amounts written in words, as the assistant reads them", () => {
    const masked = maskNumbers({ text: "bensin dua puluh ribu, gaji sejuta lima ratus ribu, dua orang" });
    expect(masked.text).not.toMatch(/dua puluh|sejuta|20|1500/);
    expect(masked.text).toContain("bensin 99rb");
    expect(masked.text).toContain("dua orang");
  });
});
