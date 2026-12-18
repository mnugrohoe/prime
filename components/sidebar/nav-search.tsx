"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Find any page or setting by name (owner 2026-12-17, after the search on top of X's, Instagram's and
// Odoo's settings). A computer opens it from the sidebar or with Ctrl+K; the phone's Menu has it inline.

export interface NavEntry {
  href: string;
  label: string;
  group: string;
  icon: React.ReactNode;
}

export interface NavSearchText {
  label: string;
  placeholder: string;
  empty: string;
  close: string;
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
    <ul className="flex flex-col divide-y rounded-xl border bg-card">
      {entries.map((e) => (
        <li key={e.href}>
          <Link
            href={e.href}
            onClick={onPick}
            className="flex min-h-12 items-center gap-3 px-3 py-2 text-sm outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg:first-child]:size-5 [&>svg:first-child]:text-muted-foreground"
          >
            {e.icon}
            <span className="flex-1 truncate">{e.label}</span>
            <span className="truncate text-xs text-muted-foreground">{e.group}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The sidebar's search button and its dialog; Ctrl+K (⌘K) opens it anywhere. */
export function NavSearchDialog({ entries, text, className, compact }: { entries: NavEntry[]; text: NavSearchText; className?: string; /** An icon button for the top bar, next to the bell. */ compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const found = matchEntries(entries, query);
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
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={text.placeholder} aria-label={text.placeholder} />
          </form>
          <div className="max-h-[50vh] overflow-y-auto">
            {found.length === 0 ? <p className="p-3 text-sm text-muted-foreground">{text.empty}</p> : <Results entries={found} onPick={() => { setOpen(false); setQuery(""); }} />}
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
