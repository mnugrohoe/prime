"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackageIcon, ReceiptTextIcon, SearchIcon, StoreIcon } from "lucide-react";
import { MIN_QUERY, type RecordHit, type RecordKind } from "@/features/search/client";
import { localizePath, type Locale } from "@/lib/i18n/config";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Find any page or setting by name (owner 2026-12-17, after the search on top of X's, Instagram's and
// Odoo's settings). A computer opens it from the sidebar or with Ctrl+K; the phone's Menu has it inline.
// On a computer it is also the command palette (R4.8, Q92): the "add" actions, which open the entry form on
// its own screen (Q I2), come first, and from two letters it searches transactions, assets and vendors too.

export interface NavEntry {
  href: string;
  label: string;
  group: string;
  icon: React.ReactNode;
  /** A record's second line: its date and amount, type or plate. */
  detail?: string;
}

export interface NavSearchText {
  label: string;
  placeholder: string;
  empty: string;
  close: string;
}

/** The palette's part: its add actions and the record search (/api/search). */
export interface PaletteProps {
  actions: NavEntry[];
  locale: Locale;
  text: {
    placeholder: string;
    searching: string;
    failed: string;
    kinds: Record<RecordKind, string>;
  };
}

const recordIcons: Record<RecordKind, React.ReactNode> = {
  transaction: <ReceiptTextIcon />,
  asset: <PackageIcon />,
  vendor: <StoreIcon />,
};

type RecordState = { query: string; hits: RecordHit[] } | { query: string; failed: true } | null;

/** Transactions, assets and vendors matching the query, fetched after a short pause in typing. */
function useRecords(query: string, enabled: boolean): { state: RecordState; waiting: boolean } {
  const [state, setState] = useState<RecordState>(null);
  const asked = query.trim();
  const wanted = enabled && asked.length >= MIN_QUERY;
  useEffect(() => {
    if (!wanted) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(asked)}`, { signal: abort.signal })
        .then((response) => (response.ok ? (response.json() as Promise<RecordHit[]>) : Promise.reject(new Error(String(response.status)))))
        .then((hits) => setState({ query: asked, hits }))
        .catch(() => {
          if (!abort.signal.aborted) setState({ query: asked, failed: true });
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [asked, wanted]);
  return { state: wanted && state?.query === asked ? state : null, waiting: wanted && state?.query !== asked };
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Entries whose name or group holds every typed word. */
export function matchEntries(entries: NavEntry[], query: string): NavEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  return entries.filter((e) => {
    const hay = fold(`${e.label} ${e.group}`);
    return words.every((w) => hay.includes(w));
  });
}

function Results({ entries, onPick }: { entries: NavEntry[]; onPick?: () => void }) {
  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-card">
      {entries.map((e) => (
        <li key={`${e.group}:${e.href}:${e.label}`}>
          <Link
            href={e.href}
            onClick={onPick}
            className="flex min-h-12 items-center gap-3 px-3 py-2 text-sm outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg:first-child]:size-5 [&>svg:first-child]:text-muted-foreground"
          >
            {e.icon}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{e.label}</span>
              {e.detail ? <span className="truncate text-xs text-muted-foreground">{e.detail}</span> : null}
            </span>
            <span className="truncate text-xs text-muted-foreground">{e.group}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The sidebar's search button and its dialog; Ctrl+K (⌘K) opens it anywhere. */
export function NavSearchDialog({ entries, text, className, compact, palette }: { entries: NavEntry[]; text: NavSearchText; className?: string; /** An icon button for the top bar, next to the bell. */ compact?: boolean; /** The command palette's add actions and record search. */ palette?: PaletteProps }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const records = useRecords(query, open && Boolean(palette));
  const hits: NavEntry[] =
    palette && records.state && "hits" in records.state
      ? records.state.hits.map((hit) => ({ href: localizePath(palette.locale, hit.url), label: hit.label, detail: hit.detail, group: palette.text.kinds[hit.kind], icon: recordIcons[hit.kind] }))
      : [];
  const found = [...matchEntries(palette?.actions ?? [], query), ...matchEntries(entries, query), ...hits];
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={text.label}
          title={`${text.label} (Ctrl K)`}
          className={cn("flex h-8 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring", className)}
        >
          <SearchIcon aria-hidden className="size-4 shrink-0" />
          <kbd className="rounded border px-1 text-xs">Ctrl K</kbd>
        </button>
      ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={text.label}
        className={cn("flex h-9 w-full items-center gap-2 rounded-lg border bg-background px-2.5 text-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0", className)}
      >
        <SearchIcon aria-hidden className="size-4 shrink-0" />
        <span className="flex-1 truncate text-left group-data-[collapsible=icon]:hidden">{text.label}</span>
        <kbd className="rounded border px-1 text-xs group-data-[collapsible=icon]:hidden">Ctrl K</kbd>
      </button>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <DialogContent closeLabel={text.close} className="top-[15%] translate-y-0 gap-3 sm:max-w-lg">
          <DialogTitle className="sr-only">{text.label}</DialogTitle>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (found[0]) {
                router.push(found[0].href);
                setOpen(false);
                setQuery("");
              }
            }}
          >
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={palette?.text.placeholder ?? text.placeholder} aria-label={palette?.text.placeholder ?? text.placeholder} />
          </form>
          <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
            {found.length > 0 ? <Results entries={found} onPick={() => { setOpen(false); setQuery(""); }} /> : records.waiting ? null : <p className="p-3 text-sm text-muted-foreground">{text.empty}</p>}
            {palette && records.waiting ? <p role="status" className="px-3 text-sm text-muted-foreground">{palette.text.searching}</p> : null}
            {palette && records.state && "failed" in records.state ? <p role="alert" className="px-3 text-sm text-destructive">{palette.text.failed}</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The phone Menu's search: typing replaces the grouped lists with what matches. */
export function NavSearchInline({ entries, text, children }: { entries: NavEntry[]; text: NavSearchText; children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const found = matchEntries(entries, query);
  return (
    <>
      <div className="relative">
        <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input ref={field} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={text.placeholder} aria-label={text.placeholder} className="h-11 pl-9" />
      </div>
      {query.trim() === "" ? children : found.length === 0 ? <p className="text-sm text-muted-foreground">{text.empty}</p> : <Results entries={found} />}
    </>
  );
}
