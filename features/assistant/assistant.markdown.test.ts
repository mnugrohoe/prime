import { describe, expect, it } from "vitest";
import { repairMarkdown } from "./assistant.markdown";

describe("repairMarkdown", () => {
  it("rebuilds a table squashed onto one line, with the prose around it", () => {
    const flat = "Berikut kategori terbesar Anda: | Kategori | Jumlah | | :--- | :--- | | Dining Out | Rp 3.946.225 | | Groceries | Rp 1.426.665 | Saran saya: masak di rumah.";
    expect(repairMarkdown(flat)).toBe(
      "Berikut kategori terbesar Anda:\n\n| Kategori | Jumlah |\n| :--- | :--- |\n| Dining Out | Rp 3.946.225 |\n| Groceries | Rp 1.426.665 |\n\nSaran saya: masak di rumah.",
    );
  });
  it("handles a table with no text after it and three columns", () => {
    expect(repairMarkdown("| A | B | C | | --- | --- | --- | | 1 | 2 | 3 |")).toBe("| A | B | C |\n| --- | --- | --- |\n| 1 | 2 | 3 |");
  });
  it("leaves a table that is already laid out, and plain text, alone", () => {
    const ok = "Intro\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nEnd";
    expect(repairMarkdown(ok)).toBe(ok);
    expect(repairMarkdown("Total **Rp 1.000** | tidak ada tabel")).toBe("Total **Rp 1.000** | tidak ada tabel");
  });
});
