import type { FilterQuery, FilterRule } from "@/components/reui/filters/filters-types";
import { persons, type Person } from "@/lib/domain";
import type { ListFilter, Pick as Picks } from "./transaction.view";

// The Transactions filter chips (components/reui/filters) and the list filter, both ways. A chip is
// one rule: account, category or person "is" (any of) or "is not" (none of) some picks, and the
// amount "is at least", "is at most" or "is between". An unfinished chip (no condition or no value
// yet) filters nothing.

export type Chips = Pick<ListFilter, "accounts" | "categories" | "persons" | "minAmount" | "maxAmount">;

export const IS = "is_any_of";
export const IS_NOT = "is_none_of";
export const AT_LEAST = "gte";
export const AT_MOST = "lte";
export const BETWEEN = "between";

/** The chips part of a list filter. */
export function chipsOf(filter: ListFilter): Chips {
  const { accounts, categories, persons: people, minAmount, maxAmount } = filter;
  return { accounts, categories, persons: people, minAmount, maxAmount };
}

const rule = (field: string, operator: string, value: unknown): FilterRule => ({
  id: `chip-${field}`,
  type: "rule",
  path: [field],
  operator,
  value,
});

const pickRule = (field: string, pick: Picks<string> | null) =>
  pick?.ids.length ? [rule(field, pick.not ? IS_NOT : IS, [...pick.ids])] : [];

/** The chips a list filter shows (an empty filter shows none). */
export function chipsToQuery(filter: Chips): FilterQuery {
  const rules: FilterRule[] = [
    ...pickRule("account", filter.accounts),
    ...pickRule("category", filter.categories),
    ...pickRule("person", filter.persons),
  ];
  const { minAmount: min, maxAmount: max } = filter;
  if (min !== null && max !== null) rules.push(rule("amount", BETWEEN, [min, max]));
  else if (min !== null) rules.push(rule("amount", AT_LEAST, min));
  else if (max !== null) rules.push(rule("amount", AT_MOST, max));
  return { id: "root", type: "group", combinator: "and", rules };
}

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function readPick(node: FilterRule): Picks<string> | null {
  if (node.operator !== IS && node.operator !== IS_NOT) return null;
  const ids = Array.isArray(node.value) ? node.value.filter((v): v is string => typeof v === "string") : [];
  return ids.length ? { not: node.operator === IS_NOT, ids } : null;
}

/** What the finished chips filter by. A later chip on the same field wins. */
export function queryToChips(query: FilterQuery): Chips {
  const chips: Chips = { accounts: null, categories: null, persons: null, minAmount: null, maxAmount: null };
  for (const node of query.rules) {
    if (node.type !== "rule") continue;
    const field = node.path[0];
    if (field === "account" || field === "category") {
      const pick = readPick(node);
      if (pick) chips[field === "account" ? "accounts" : "categories"] = pick;
    } else if (field === "person") {
      const pick = readPick(node);
      const ids = pick?.ids.filter((v): v is Person => (persons as readonly string[]).includes(v)) ?? [];
      if (pick && ids.length) chips.persons = { not: pick.not, ids };
    } else if (field === "amount") {
      if (node.operator === AT_LEAST && isAmount(node.value)) {
        chips.minAmount = node.value;
        chips.maxAmount = null;
      } else if (node.operator === AT_MOST && isAmount(node.value)) {
        chips.minAmount = null;
        chips.maxAmount = node.value;
      } else if (node.operator === BETWEEN && Array.isArray(node.value)) {
        const [min, max] = node.value as unknown[];
        if (!isAmount(min) && !isAmount(max)) continue;
        chips.minAmount = isAmount(min) ? min : null;
        chips.maxAmount = isAmount(max) ? max : null;
      }
    }
  }
  return chips;
}

const samePick = (a: Picks<string> | null, b: Picks<string> | null) =>
  a === b || (!!a && !!b && a.not === b.not && a.ids.length === b.ids.length && a.ids.every((id, i) => id === b.ids[i]));

/** Whether two filters have the same chips (so the chip row need not be rebuilt). */
export function sameChips(a: Chips, b: Chips): boolean {
  return (
    samePick(a.accounts, b.accounts) &&
    samePick(a.categories, b.categories) &&
    samePick(a.persons, b.persons) &&
    a.minAmount === b.minAmount &&
    a.maxAmount === b.maxAmount
  );
}
