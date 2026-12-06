import { describe, expect, it } from "vitest";
import type { FilterQuery, FilterRule } from "@/components/reui/filters/filters-types";
import { AT_LEAST, AT_MOST, BETWEEN, chipsOf, chipsToQuery, IS, IS_NOT, queryToChips, sameChips } from "./transaction-filter-chips";
import { emptyFilter, fitsFilter, toQueryFilter, type ListFilter } from "./transaction.view";

const query = (...rules: Partial<FilterRule>[]): FilterQuery => ({
  id: "root",
  type: "group",
  combinator: "and",
  rules: rules.map((r, i) => ({ id: `r${i}`, type: "rule", path: [], operator: "", value: undefined, ...r })),
});
const none = chipsOf(emptyFilter());

describe("filter chips", () => {
  it("shows no chips for an empty filter", () => {
    expect(chipsToQuery(none).rules).toEqual([]);
  });

  it("round-trips picks, is and is not, and each amount shape", () => {
    const shapes: ListFilter[] = [
      { ...emptyFilter(), accounts: { not: false, ids: ["bca", "cash"] } },
      { ...emptyFilter(), categories: { not: true, ids: ["transfer"] }, persons: { not: false, ids: ["Istri"] } },
      { ...emptyFilter(), minAmount: 10000 },
      { ...emptyFilter(), maxAmount: 50000 },
      { ...emptyFilter(), minAmount: 10000, maxAmount: 50000 },
    ];
    for (const filter of shapes) {
      const chips = chipsOf(filter);
      expect(sameChips(queryToChips(chipsToQuery(chips)), chips)).toBe(true);
    }
  });

  it("reads the amount operators", () => {
    expect(queryToChips(query({ path: ["amount"], operator: AT_LEAST, value: 5 }))).toMatchObject({ minAmount: 5, maxAmount: null });
    expect(queryToChips(query({ path: ["amount"], operator: AT_MOST, value: 9 }))).toMatchObject({ minAmount: null, maxAmount: 9 });
    expect(queryToChips(query({ path: ["amount"], operator: BETWEEN, value: [5, undefined] }))).toMatchObject({ minAmount: 5, maxAmount: null });
  });

  it("ignores unfinished chips and values it cannot use", () => {
    const chips = queryToChips(
      query(
        { path: ["category"], operator: "", value: undefined },
        { path: ["account"], operator: IS, value: [] },
        { path: ["person"], operator: IS, value: ["Nobody"] },
        { path: ["amount"], operator: AT_LEAST, value: -1 },
        { path: ["amount"], operator: BETWEEN, value: [undefined, undefined] },
      ),
    );
    expect(sameChips(chips, none)).toBe(true);
  });

  it("lets a later chip on the same field win", () => {
    const chips = queryToChips(
      query({ path: ["category"], operator: IS, value: ["food"] }, { path: ["category"], operator: IS_NOT, value: ["rent"] }),
    );
    expect(chips.categories).toEqual({ not: true, ids: ["rent"] });
  });
});

describe("picks in the list filter", () => {
  it("sends is and is not to the server", () => {
    const filter: ListFilter = {
      ...emptyFilter(),
      accounts: { not: true, ids: ["cash"] },
      categories: { not: false, ids: ["food", "dining"] },
      persons: { not: true, ids: ["Kids"] },
    };
    expect(toQueryFilter(filter)).toEqual({ notAccountAppIds: ["cash"], categoryAppIds: ["food", "dining"], notPersons: ["Kids"] });
  });

  it("keeps a page's own account over the account chip", () => {
    const filter: ListFilter = { ...emptyFilter(), accountAppId: "bca", accounts: { not: false, ids: ["cash"] } };
    expect(toQueryFilter(filter)).toEqual({ accountAppIds: ["bca"] });
  });

  it("places an unsaved row by its picks", () => {
    const row = { date: new Date(Date.UTC(2026, 11, 1)), accountAppId: "bca", categoryAppId: "food", person: "Istri", amount: 100 };
    const fits = (filter: Partial<ListFilter>) => fitsFilter(row as never, { ...emptyFilter(), ...filter });
    expect(fits({ categories: { not: false, ids: ["food", "rent"] } })).toBe(true);
    expect(fits({ categories: { not: true, ids: ["food"] } })).toBe(false);
    expect(fits({ persons: { not: true, ids: ["Kids"] } })).toBe(true);
    expect(fits({ accounts: { not: false, ids: ["cash"] } })).toBe(false);
  });
});
