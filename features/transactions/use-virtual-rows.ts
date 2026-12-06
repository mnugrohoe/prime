"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useVirtualizer, useWindowVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import type { TransactionListState } from "./use-transaction-list";

// Windowed rows for the transaction lists (owner 2026-12-05): only the rows near the screen are in the
// page, and the next page loads by itself when the last loaded row comes near. It works on the window
// (the phone list, an account's page) or on a box that scrolls by itself (the Transactions table on a
// computer, `inBox`). Rows differ in height (day headers, wrapped names, open transfers), so every
// drawn row is measured: give it `ref={measure}` and `data-index={item.index}`.

/** How many rows before the end the next page starts loading. */
const PREFETCH_ROWS = 15;
/** The viewport the server draws rows for, before the real one is measured. */
const FIRST_SCREEN = { width: 400, height: 900 };

export function useVirtualRows<Start extends HTMLElement = HTMLElement>({
  count,
  getKey,
  estimate,
  list,
  inBox = false,
}: {
  count: number;
  /** A row's own key: heights are remembered per row, not per position, so a filter change keeps them right. */
  getKey: (index: number) => string;
  /** A row's height before it is measured, in px. */
  estimate: (index: number) => number;
  list: TransactionListState;
  /** Whether a box of its own scrolls (put `box` on it as its ref); the window scrolls otherwise. */
  inBox?: boolean;
}) {
  // the first row's distance from the top of what scrolls (the page, or the box under its sticky headings)
  // a callback ref kept in state, so what the hook returns holds no ref to read during render
  const [start, anchor] = useState<Start | null>(null);
  const [scroller, box] = useState<HTMLElement | null>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    if (!start) return;
    const measureMargin = () => {
      const top = start.getBoundingClientRect().top;
      const next = Math.round(
        inBox && scroller ? top - scroller.getBoundingClientRect().top + scroller.scrollTop : top + window.scrollY,
      );
      setMargin((current) => (current === next ? current : next));
    };
    measureMargin();
    // what sits above the rows can change height (the selection bar, wrapped filters)
    const observer = new ResizeObserver(measureMargin);
    observer.observe((inBox && scroller) || document.body);
    return () => observer.disconnect();
  }, [start, scroller, inBox]);

  // a phone-sized first screen, so the server already draws the first rows (LCP, docs/17-PERFORMANCE.md)
  const common = { count, getItemKey: getKey, estimateSize: estimate, overscan: 8, scrollMargin: margin, initialRect: FIRST_SCREEN };
  // both hooks run every render (the rules of hooks); only the one that fits is switched on. The React
  // Compiler leaves this hook unmemoized (TanStack Virtual returns fresh functions), which is what it needs.
  // eslint-disable-next-line react-hooks/incompatible-library
  const boxed = useVirtualizer({ ...common, getScrollElement: () => scroller, enabled: inBox });
  const windowed = useWindowVirtualizer({ ...common, enabled: !inBox });
  const virtualizer = inBox ? boxed : windowed;
  const items = virtualizer.getVirtualItems();

  // the next page, once the last drawn row is near the end of what is loaded
  const last = items.at(-1)?.index ?? -1;
  const { query } = list;
  const wantMore = count > 0 && last >= count - PREFETCH_ROWS && query.hasNextPage && !query.isFetchingNextPage && !query.isError;
  // once per approach: a second call while a page loads would cancel and restart it
  const fetchNext = useRef(query.fetchNextPage);
  fetchNext.current = query.fetchNextPage;
  useLayoutEffect(() => {
    if (wantMore) void fetchNext.current({ cancelRefetch: false });
  }, [wantMore]);

  const total = virtualizer.getTotalSize();
  return {
    items,
    /** Space above and below the drawn rows, so the scrollbar matches the whole list. */
    before: items.length ? items[0].start - margin : 0,
    after: items.length ? total + margin - items.at(-1)!.end : 0,
    measure: virtualizer.measureElement,
    /** Put on the list element (the tbody or ul): where the first row starts. */
    anchor,
    /** Put on the box that scrolls, when `inBox`. */
    box,
  };
}

export type { VirtualItem };
