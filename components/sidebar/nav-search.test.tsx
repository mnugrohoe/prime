import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NavSearchDialog, type PaletteProps } from "./nav-search";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// The command palette (R4.8): add actions first, then pages, then the records /api/search found.
const text = { label: "Search", placeholder: "Find a page", empty: "Nothing matches.", close: "Close" };
const palette: PaletteProps = {
  locale: "id",
  actions: [{ href: "/id/transactions?add=EXPENSE", label: "Tambah pengeluaran", group: "Tambah", icon: null }],
  text: { placeholder: "Cari", searching: "Mencari…", failed: "Gagal", kinds: { transaction: "Transaksi", asset: "Aset", vendor: "Vendor" } },
};

describe("NavSearchDialog as the palette", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the add actions, then shows the records the search finds, linked in this language", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([{ kind: "asset", url: "/assets/abc", label: "Honda Beat", detail: "Kendaraan · B1234XYZ" }]), { status: 200 }),
    );
    render(<NavSearchDialog compact entries={[{ href: "/id/fuel", label: "BBM", group: "Aset", icon: null }]} text={text} palette={palette} />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("Tambah pengeluaran")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Cari"), { target: { value: "honda" } });
    const hit = await screen.findByText("Honda Beat", {}, { timeout: 2000 });
    expect(hit.closest("a")?.getAttribute("href")).toBe("/id/assets/abc");
    expect(screen.getByText("Kendaraan · B1234XYZ")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/search?q=honda", expect.anything());
  });

  it("says when the record search failed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));
    render(<NavSearchDialog compact entries={[]} text={text} palette={palette} />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(await screen.findByPlaceholderText("Cari"), { target: { value: "zz" } });
    expect(await screen.findByText("Gagal", {}, { timeout: 2000 })).toBeTruthy();
  });
});
