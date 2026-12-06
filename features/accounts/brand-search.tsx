"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/form-field";
import { cleanDomain } from "@/lib/account-brands";
import { brandfetchClientId } from "@/lib/account-logos";
import type { Messages } from "@/lib/i18n/messages";

// Finds any bank or wallet for the account card (owner request 2026-12-06, DESIGN.md §9 "Account cards"):
// Brandfetch's Brand Search turns a typed name into websites, and the owner picks one. Only the picked
// domain is saved; the names and icons are shown live and never stored, as Brandfetch requires. Without
// a client id, or when search fails, a typed website still works.

interface Match {
  name: string | null;
  domain: string;
  icon: string | null;
}

type SearchState = { status: "idle" } | { status: "loading" } | { status: "done"; matches: Match[] } | { status: "failed" };

export function BrandSearch({
  t,
  cancelLabel,
  onPick,
  onCancel,
}: {
  t: Messages["accounts"];
  cancelLabel: string;
  onPick: (domain: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const typed = cleanDomain(query);
  const term = query.trim();

  useEffect(() => {
    if (!brandfetchClientId || term.length < 2) return;
    const controller = new AbortController();
    // wait for a pause in typing: the search allows 200 requests per 5 minutes from one address
    const timer = setTimeout(async () => {
      setState({ status: "loading" });
      try {
        const response = await fetch(
          `https://api.brandfetch.io/v2/search/${encodeURIComponent(term)}?c=${encodeURIComponent(brandfetchClientId)}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as { name?: string | null; domain?: string; icon?: string | null }[];
        const matches = body
          .filter((m) => typeof m.domain === "string" && cleanDomain(m.domain))
          .slice(0, 6)
          .map((m) => ({ name: m.name ?? null, domain: cleanDomain(m.domain!)!, icon: m.icon ?? null }));
        setState({ status: "done", matches });
      } catch {
        if (!controller.signal.aborted) setState({ status: "failed" });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const shown = term.length >= 2 ? state : { status: "idle" as const };
  const matches = shown.status === "done" ? shown.matches : [];
  const offerTyped = typed && !matches.some((m) => m.domain === typed);

  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <Field id={`${id}-q`} label={t.brandSearch} hint={brandfetchClientId ? t.brandSearchHint : t.brandSearchHintWebsite}>
        <Input
          id={`${id}-q`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={60}
          autoComplete="off"
          autoFocus
          aria-describedby={`${id}-q-hint ${id}-status`}
        />
      </Field>
      <p id={`${id}-status`} role="status" className="text-sm text-muted-foreground empty:hidden">
        {shown.status === "loading"
          ? t.brandSearching
          : shown.status === "failed"
            ? t.brandSearchFailed
            : shown.status === "done" && matches.length === 0 && !offerTyped
              ? t.brandNoMatch
              : ""}
      </p>
      {(matches.length > 0 || offerTyped) && (
        <ul className="flex flex-col">
          {matches.map((m) => (
            <li key={m.domain}>
              <button
                type="button"
                onClick={() => onPick(m.domain)}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:outline-ring md:min-h-9"
              >
                {m.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Brandfetch's icon address must be used as it is
                  <img src={m.icon} alt="" width={24} height={24} className="size-6 shrink-0 rounded" referrerPolicy="strict-origin-when-cross-origin" />
                ) : (
                  <span aria-hidden className="size-6 shrink-0 rounded bg-muted" />
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{m.name ?? m.domain}</span>
                  <span className="truncate text-xs text-muted-foreground">{m.domain}</span>
                </span>
              </button>
            </li>
          ))}
          {offerTyped && (
            <li>
              <button
                type="button"
                onClick={() => onPick(typed)}
                className="flex min-h-11 w-full items-center rounded-md px-2 text-left text-sm font-medium hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:outline-ring md:min-h-9"
              >
                {t.brandUseWebsite.replace("{domain}", typed)}
              </button>
            </li>
          )}
        </ul>
      )}
      <div>
        <Button type="button" variant="outline" onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}
