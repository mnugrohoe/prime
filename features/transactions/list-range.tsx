"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { DayRange } from "@/components/date-range.rules";

// A fixed date range a page gives its transactions list from its own state (Reconcile, owner
// 2026-12-08). The list reads it on every render, so a new range shows at once; the list's own filter
// keeps its search and chips. Without a provider the list keeps the range it was rendered with.

const ListRangeContext = createContext<DayRange | null>(null);

export function ListRangeProvider({ range, children }: { range: DayRange; children: ReactNode }) {
  return <ListRangeContext.Provider value={range}>{children}</ListRangeContext.Provider>;
}

/** The page's fixed range for the list, or null when the page sets none. */
export const useListRange = () => useContext(ListRangeContext);
