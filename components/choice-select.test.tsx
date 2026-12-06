import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChoiceSelect, SEARCH_FROM, type Choice } from "./choice-select";

const search = { placeholder: "Search", empty: "Nothing matches." };
const names = ["Groceries", "Rent", "Fuel", "Salary", "Dining", "Electricity", "Water", "Internet", "Phone", "Parking", "Gifts", "Medicine"];
const many: Choice<string | null>[] = [{ value: null, label: "Any category" }, ...names.map((n) => ({ value: n.toLowerCase(), label: n }))];

describe("ChoiceSelect", () => {
  it("keeps a short list a plain select, with no search box", async () => {
    render(<ChoiceSelect id="c" aria-label="Category" value={null} onValueChange={() => {}} choices={many.slice(0, 4)} search={search} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    expect(await screen.findByRole("option", { name: "Rent" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search")).toBeNull();
  });

  it("gives a long list a search box that narrows it, and reports the pick", async () => {
    expect(many.length).toBeGreaterThanOrEqual(SEARCH_FROM);
    const onValueChange = vi.fn();
    render(<ChoiceSelect id="c" aria-label="Category" value={null} onValueChange={onValueChange} choices={many} search={search} />);
    expect(screen.getByText("Any category")).toBeTruthy();
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    const box = await screen.findByPlaceholderText("Search");
    await userEvent.type(box, "ele");
    const list = screen.getByRole("listbox");
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual(["Electricity"]);
    await userEvent.click(within(list).getByRole("option", { name: "Electricity" }));
    expect(onValueChange).toHaveBeenCalledWith("electricity");
  });

  it("says so when nothing matches", async () => {
    render(<ChoiceSelect id="c" aria-label="Category" value="rent" onValueChange={() => {}} choices={many} search={search} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.type(await screen.findByPlaceholderText("Search"), "zzz");
    expect(await screen.findByText("Nothing matches.")).toBeTruthy();
  });

  it("never searches without the texts", async () => {
    render(<ChoiceSelect id="c" aria-label="Category" value={null} onValueChange={() => {}} choices={many} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    expect(await screen.findByRole("option", { name: "Rent" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search")).toBeNull();
  });
});
