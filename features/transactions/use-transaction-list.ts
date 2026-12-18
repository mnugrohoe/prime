"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQueryClient, type InfiniteData, type QueryKey } from "@tanstack/react-query";
import type { ActionResult } from "@/lib/action-result";
import { toast } from "@/components/ui/toast";
import { deleteTransactions, fetchTransactions, linkRows, unlinkGroup } from "./transaction.actions";
import { groupShape, type Transaction } from "./transaction.rules";
import { emptyFilter, pageParams, toListRows, toQueryFilter, withDraft, withoutDraft, withSavedId, transactionListsKey, transactionsKey, type ListFilter, type ListRow, type Lookups, linkedFilter } from "./transaction.view";
import { entryModes, type EntryMode } from "@/features/categories/client";
import { sameRange } from "@/components/date-range.rules";
import type { FormTarget } from "./transaction-form";
import type { TransactionPage } from "./transaction.queries";
import type { TransactionsText } from "./transaction-list-parts";
import { useListRange } from "./list-range";
import { listModel, readGroupBy, type GroupBy } from "./transaction-list.model";

export { groupByValues, type GroupBy, type GroupHeader } from "./transaction-list.model";

// What the transactions list does, whatever it looks like (DESIGN.md §5): the filter, the pages from
// TanStack Query (prefetched by the screen), grouping, the form target, deleting and the highlight
// after a save. The phone list and the desktop table draw it.

const GROUP_KEY = "prime.transactions.groupBy";

/** A row to delete, with the number of rows in its transfer or split (1 for a plain row). */
export interface DeletePick {
  row: ListRow;
  legCount: number;
}

export function useTransactionList({
  lookups,
  initialFilter,
  lockedAccountAppId,
  text,
}: {
  lookups: Lookups;
  initialFilter: ListFilter;
  lockedAccountAppId?: string;
  text: TransactionsText;
}) {
  const { t, people } = text;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [ownFilter, setFilter] = useState(initialFilter);
  // a page that holds the range in its own state (Reconcile) sets from and to on every render: the
  // state taken from initialFilter is kept once, so a new range from the server alone never reached it
  const pageRange = useListRange();
  const filter = useMemo(
    () => (pageRange && (pageRange.from !== ownFilter.from || pageRange.to !== ownFilter.to) ? { ...ownFilter, from: pageRange.from, to: pageRange.to } : ownFilter),
    [ownFilter, pageRange],
  );
  const [search, setSearch] = useState(initialFilter.text);
  const [groupBy, setGroupByState] = useState<GroupBy[]>(["date"]);
  /** Paths of the groups toggled from how they start: folded, or for a day after today opened (groupHeaders). */
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);
  /** Rows shown before the server has saved them (docs/17-PERFORMANCE.md #2). */
  const [pending, setPending] = useState<string[]>([]);
  /** Ids of the top-level rows picked with the checkboxes. */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toDelete, setToDelete] = useState<{ items: { appId: string; date: Date }[]; message: string } | null>(null);
  const [deleting, startDeleting] = useTransition();
  const [linking, startLinking] = useTransition();

  useEffect(() => {
    const group = readGroupBy(localStorage.getItem(GROUP_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
    if (group) setGroupByState(group);
  }, []);

  function setGroupBy(next: GroupBy) {
    setGroupByState([next]);
    setFolded(new Set());
    localStorage.setItem(GROUP_KEY, JSON.stringify([next]));
  }

  function toggleFolded(path: string) {
    setFolded((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  // the search waits for a pause in typing
  useEffect(() => {
    const timer = setTimeout(() => setFilter((f) => (f.text === search ? f : { ...f, text: search })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (highlight.length === 0) return;
    const timer = setTimeout(() => setHighlight([]), 1200);
    return () => clearTimeout(timer);
  }, [highlight]);

  const query = useInfiniteQuery({
    queryKey: transactionsKey(filter),
    queryFn: async ({ pageParam }) => {
      const result = await fetchTransactions(toQueryFilter(filter), pageParam);
      if (!result.ok) throw new Error(result.error.code);
      return result.data;
    },
    ...pageParams(),
  });

  // names, sorting and grouping: pure rules in transaction-list.model.ts, rebuilt when the lookups or words change
  const model = useMemo(
    () => listModel(lookups, { people, today: t.today, yesterday: t.yesterday, scheduled: t.scheduled, transferOf: t.transferOf, splitOf: t.splitOf }),
    [lookups, people, t],
  );
  const { typeOf, accountById } = model;

  const rows = useMemo(
    () =>
      toListRows(
        query.data?.pages.flatMap((page) => page.rows) ?? [],
        typeOf,
        (id) => accountById.get(id)?.currency,
      ),
    [query.data, typeOf, accountById],
  );

  // A link from Home (antislop audit 004 #6, #8): ?add=EXPENSE or ?add=TRANSFER opens a new entry on that
  // tab, ?open=<app_id> opens that entry once the first page has it. The parameters are then removed, so
  // a reload or Back does not open the form again.
  const [link, setLink] = useState<{ add?: EntryMode; open?: string } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const add = params.get("add");
    const open = params.get("open");
    const linked = linkedFilter(params);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the link once after hydration
    if (linked) setFilter((current) => ({ ...current, ...linked }));
    if (!add && !open && !linked) return;
    setLink({ add: add && add in entryModes ? (add as EntryMode) : undefined, open: open ?? undefined });
    for (const name of ["add", "open", "categories", "from", "to"]) params.delete(name);
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);
  useEffect(() => {
    if (!link) return;
    if (link.add) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the link opens the form once
      setTarget({ kind: "new", accountAppId: lockedAccountAppId ?? null, mode: link.add });
      setLink(null);
      return;
    }
    if (query.isPending) return;
    for (const row of rows) {
      if (row.kind !== "group" && row.entry.appId === link.open) {
        setTarget({ kind: "edit", entry: row.entry, legCount: 1 });
        break;
      }
      const leg = row.subRows?.find((sub) => sub.entry.appId === link.open);
      if (leg) {
        setTarget({ kind: "edit", entry: leg.entry, legCount: row.legs.length });
        break;
      }
    }
    setLink(null);
  }, [link, rows, query.isPending, lockedAccountAppId]);

  const groupedRows = useMemo(() => model.sortForGroups(rows, groupBy), [model, rows, groupBy]);
  const { headerBefore, hiddenRows } = useMemo(() => model.groupHeaders(groupedRows, groupBy, folded), [model, groupedRows, groupBy, folded]);
  const { accountLine, titleOf, categoryOf } = model;
  const secondLineOf = (row: ListRow) => model.secondLineOf(row, groupBy);

  // only rows in view count as selected, so a changed filter never deletes rows the user cannot see
  // a row still being saved takes no action, so it never counts as selected
  const selectable = groupedRows.filter((r) => !pending.includes(r.entry.appId));
  const selectedRows = selectable.filter((r) => selected.has(r.id));
  const allSelected = selectable.length > 0 && selectedRows.length === selectable.length;

  function toggleSelected(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** True when these rows are a transfer or split the form edits as one (groupShape). */
  function canEditGroup(legs: Transaction[]): boolean {
    return groupShape(legs.map((leg) => typeOf(leg.categoryAppId)), legs.some((leg) => leg.sourceType != null)) !== null;
  }

  /** Opens the whole transfer or split in one form; false (and nothing opens) for another shape. */
  function openGroup(legs: Transaction[]): boolean {
    if (!canEditGroup(legs)) return false;
    setTarget({ kind: "editGroup", legs });
    return true;
  }

  /** Opens the form on a plain row or a leg; `legCount` is the size of its transfer or split. */
  function openEntry(row: ListRow, legCount: number) {
    if (pending.includes(row.entry.appId) || row.entry.appId.startsWith("pending-")) return;
    setTarget({ kind: "edit", entry: row.entry, legCount });
  }

  /** Opens the confirmation for these rows; a leg or a group takes its whole transfer or split. */
  function askDelete(picked: DeletePick[]) {
    const items = picked.map(({ row }) => ({ appId: row.entry.appId, date: row.entry.date }));
    let message: string;
    if (picked.length > 1) message = t.confirmDeleteMany.replace("{count}", String(picked.length));
    else message = picked[0]!.legCount > 1 ? t.confirmDeleteGroup.replace("{count}", String(picked[0]!.legCount)) : t.confirmDelete;
    setToDelete({ items, message });
  }

  /**
   * Shows a plain entry in the list at once and saves it in the background (docs/17-PERFORMANCE.md #2).
   * If the save fails, the draft leaves the list and the form opens again with what was typed. Only the
   * list pages are touched: Reconcile's sums and the graph sit under "transactions" too, with other data.
   */
  async function saveInBackground(
    draft: Transaction,
    save: () => Promise<ActionResult<{ appIds: string[] }>>,
    retry: FormTarget,
    message: string,
  ) {
    let before: [QueryKey, InfiniteData<TransactionPage> | undefined][] = [];
    let result: ActionResult<{ appIds: string[] }>;
    try {
      // a list still on its first read keeps reading: cancelled, it would show a skeleton for the whole save
      await queryClient.cancelQueries({ queryKey: transactionListsKey, predicate: (q) => q.state.data !== undefined });
      before = queryClient.getQueriesData<InfiniteData<TransactionPage>>({ queryKey: transactionListsKey });
      for (const [queryKey, data] of before) {
        const listFilter = queryKey[2] as ListFilter | undefined;
        if (!Array.isArray(data?.pages) || !listFilter) continue;
        queryClient.setQueryData<InfiniteData<TransactionPage>>(queryKey, { ...data, pages: withDraft(data.pages, draft, listFilter) });
      }
      setPending((ids) => [...ids, draft.appId]);
      result = await save();
    } catch {
      result = { ok: false, error: { code: "STORAGE", message: "The save did not reach the server" } };
    }
    setPending((ids) => ids.filter((id) => id !== draft.appId));
    if (!result.ok) {
      // only this draft goes back: another save still running keeps its row
      for (const [queryKey, data] of before) {
        if (!Array.isArray(data?.pages)) continue;
        queryClient.setQueryData<InfiniteData<TransactionPage>>(queryKey, (now) =>
          now && Array.isArray(now.pages) ? { ...now, pages: withoutDraft(now.pages, data.pages, draft.appId) } : now,
        );
      }
      // a read cancelled for the draft fetches again
      void queryClient.invalidateQueries({ queryKey: transactionListsKey });
      // what to do, then why (owner 2026-12-09): the entry is open again to save once more
      toast.add({ title: text.t.notSaved, description: text.errors[result.error.code] ?? text.errors.STORAGE, type: "error" });
      setTarget(retry);
      return;
    }
    // a new row still carries its temporary id: an edit of it would answer "gone" until the list is read again
    const [appId] = result.data.appIds;
    if (appId)
      queryClient.setQueriesData<InfiniteData<TransactionPage>>({ queryKey: transactionListsKey }, (now) =>
        now && Array.isArray(now.pages) ? { ...now, pages: withSavedId(now.pages, draft.appId, appId) } : now,
      );
    toast.add({ title: message, type: "success" });
    saved(result.data.appIds);
  }

  function saved(ids: string[]) {
    setHighlight(ids);
    void queryClient.invalidateQueries({ queryKey: ["transactions"] });
    router.refresh();
  }

  function runDelete() {
    if (!toDelete) return;
    const { items } = toDelete;
    startDeleting(async () => {
      const result = await deleteTransactions(items);
      setToDelete(null);
      if (!result.ok) {
        toast.add({ title: text.errors[result.error.code] ?? text.errors.STORAGE, type: "error" });
        return;
      }
      const { appIds, skipped } = result.data;
      if (appIds.length > 0)
        toast.add({
          title: items.length > 1 ? t.deletedMany.replace("{count}", String(items.length - skipped)) : t.deleted,
          type: "success",
        });
      if (skipped > 0) toast.add({ title: t.skippedMany.replace("{count}", String(skipped)), type: "warning" });
      setSelected(new Set());
      saved([]);
    });
  }

  /**
   * Whether the picked rows can become one transfer or split (owner 2026-12-05): plain rows, and at
   * most one transfer or split they join (a fee found later), 2 to 20 rows in all, of one date, none
   * made by a log, whose types make a group (groupShape). The server also checks a transfer balances.
   */
  function canLink(rows: ListRow[]): boolean {
    if (rows.length < 2) return false;
    if (rows.filter((row) => row.kind === "group").length > 1) return false;
    if (rows.some((row) => row.kind === "single" && row.entry.groupId)) return false;
    const legs = rows.flatMap((row) => row.legs);
    if (legs.length > 20 || legs.some((leg) => leg.sourceType != null)) return false;
    if (new Set(legs.map((leg) => leg.date.toISOString().slice(0, 10))).size > 1) return false;
    return groupShape(legs.map((leg) => typeOf(leg.categoryAppId)), false) !== null;
  }

  /** The reason a link or unlink failed, in the list's words. */
  function linkError(result: { error: { code: string; details?: { fields?: Record<string, string[]> } } }): string {
    const reason = result.error.details?.fields?.group?.[0] ?? result.error.details?.fields?.to?.[0];
    const known = reason && reason in t.linkErrors ? t.linkErrors[reason as keyof typeof t.linkErrors] : null;
    return known ?? text.errors[result.error.code as keyof typeof text.errors] ?? text.errors.STORAGE;
  }

  function linkAsOne(rows: ListRow[]) {
    startLinking(async () => {
      const result = await linkRows(rows.map((row) => ({ appId: row.entry.appId, date: row.entry.date })));
      if (!result.ok) {
        toast.add({ title: linkError(result), type: "error" });
        return;
      }
      toast.add({ title: result.data.shape === "transfer" ? t.linkedTransfer : t.linkedSplit, type: "success" });
      setSelected(new Set());
      saved(result.data.appIds);
    });
  }

  function unlinkLegs(legs: Transaction[]) {
    const groupId = legs[0]?.groupId;
    if (!groupId) return;
    startLinking(async () => {
      const result = await unlinkGroup(groupId);
      if (!result.ok) {
        toast.add({ title: linkError(result), type: "error" });
        return;
      }
      toast.add({ title: t.unlinked, type: "success" });
      saved(result.data.appIds);
    });
  }

  // the period is not a narrowing filter: clearing keeps it, and an empty list under it is plain empty
  const narrowing = [
    // one per chip: the amount's two ends are one chip
    filter.accounts !== null,
    filter.categories !== null,
    filter.persons !== null,
    filter.minAmount !== null || filter.maxAmount !== null,
  ].filter(Boolean).length;
  /** Filters set beyond the search, for the phone's Filters button. */
  const filterCount = narrowing + (sameRange(filter.period, initialFilter.period) ? 0 : 1);
  const isFiltered = narrowing > 0 || filter.text !== "";

  function clearFilters() {
    setSearch("");
    setFilter({ ...emptyFilter(filter.period), from: filter.from, to: filter.to, accountAppId: lockedAccountAppId ?? null });
  }

  return {
    filter,
    setFilter,
    search,
    setSearch,
    groupBy,
    setGroupBy,
    toggleFolded,
    hiddenRows,
    target,
    setTarget,
    newEntry: () => setTarget({ kind: "new", accountAppId: lockedAccountAppId ?? null }),
    highlight,
    selected,
    setSelected,
    selectedRows,
    allSelected,
    toggleSelected,
    toDelete,
    setToDelete,
    deleting,
    runDelete,
    askDelete,
    openEntry,
    openGroup,
    canEditGroup,
    saved,
    saveInBackground,
    pending,
    query,
    rows: groupedRows,
    headerBefore,
    accountLine,
    titleOf,
    categoryOf,
    secondLineOf,
    canLink,
    linkAsOne,
    unlinkLegs,
    linking,
    filterCount,
    isFiltered,
    clearFilters,
  };
}

export type TransactionListState = ReturnType<typeof useTransactionList>;
