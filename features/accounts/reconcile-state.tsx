"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { sameRange, type DayRange } from "@/components/date-range.rules";
import type { Currency } from "@/lib/domain";
import { ListRangeProvider } from "@/features/transactions/client";
import { fetchRangeSums } from "./reconcile.actions";
import type { RangeSums } from "./reconcile.rules";

// Reconcile's state on the client (owner, 2026-12-08). The page holds three things, and every part of it
// reads them from here:
// - the range, one from and to: the picker draws it, the list and Prime's sums follow it, and the URL
//   mirrors it (?from=&to=) for a reload or a shared link, without loading the page again;
// - the real balance typed: nothing resets it but a reload, so a new range, a save or a list change keeps
//   it, and the difference is worked out again from the sums of the moment;
// - Prime's sums for the range, read through TanStack Query under the "transactions" key, so any save
//   that refreshes the list refreshes them too.

interface ReconcileState {
  accountAppId: string;
  currency: Currency;
  range: DayRange;
  setRange: (range: DayRange) => void;
  sums: RangeSums;
  /** Sums for a new range are on their way; the last ones still show. */
  loadingSums: boolean;
  sumsFailed: boolean;
  real: number | null;
  setReal: (real: number | null) => void;
}

const ReconcileContext = createContext<ReconcileState | null>(null);

export function useReconcile(): ReconcileState {
  const state = useContext(ReconcileContext);
  if (!state) throw new Error("useReconcile outside ReconcileProvider");
  return state;
}

/** TanStack Query key of one account's sums for a range; under "transactions", so saves refresh it. */
export const reconcileSumsKey = (accountAppId: string, range: DayRange) => ["transactions", "reconcile", accountAppId, range.from, range.to] as const;

export function ReconcileProvider({
  accountAppId,
  currency,
  path,
  initialRange,
  initialSums,
  children,
}: {
  accountAppId: string;
  currency: Currency;
  /** The page's path without the query, for the URL to mirror the range. */
  path: string;
  initialRange: DayRange;
  initialSums: RangeSums;
  children: ReactNode;
}) {
  // the server's range and sums only start the state: later renders of the page do not replace it
  const [range, setRangeState] = useState(initialRange);
  const [real, setReal] = useState<number | null>(null);

  const query = useQuery({
    queryKey: reconcileSumsKey(accountAppId, range),
    queryFn: async () => {
      const result = await fetchRangeSums({ accountAppId, from: range.from, to: range.to });
      if (!result.ok) throw new Error(result.error.code);
      return result.data;
    },
    initialData: sameRange(range, initialRange) ? initialSums : undefined,
    // a new range keeps the last sums on screen until its own arrive
    placeholderData: keepPreviousData,
  });

  function setRange(next: DayRange) {
    if (sameRange(next, range)) return;
    setRangeState(next);
    // the address follows for a reload or a link; Next keeps its router in step with replaceState
    window.history.replaceState(window.history.state, "", `${path}?from=${next.from}&to=${next.to}`);
  }

  const state: ReconcileState = {
    accountAppId,
    currency,
    range,
    setRange,
    sums: query.data ?? initialSums,
    loadingSums: query.isPlaceholderData || (query.isFetching && !query.data),
    sumsFailed: query.isError,
    real,
    setReal,
  };

  return (
    <ReconcileContext.Provider value={state}>
      <ListRangeProvider range={range}>{children}</ListRangeProvider>
    </ReconcileContext.Provider>
  );
}
