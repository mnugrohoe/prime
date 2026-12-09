"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/** Seconds between two reads while Live is on. */
export const LIVE_SECONDS = 5;

/**
 * Reads the page again from the server: Refresh once, or Live (owner 2026-12-09: "auto refresh in n seconds
 * by toggle"), every LIVE_SECONDS while the tab is visible. Off when the page opens.
 */
export function RefreshButton({ label, live, liveHint }: { label: string; live: string; liveHint: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [on, setOn] = useState(false);
  /** Counts the reads, so the ring starts filling again after each. */
  const [tick, setTick] = useState(0);
  const id = useId();

  /** One read now; the ring starts its countdown again. */
  function readNow() {
    setTick((n) => n + 1);
    startTransition(() => router.refresh());
  }

  useEffect(() => {
    if (!on) return;
    // one countdown per read: a quick read from the ring starts the next one afresh
    const timer = setTimeout(() => {
      // a hidden tab waits a round; it reads again once it is looked at
      if (document.visibilityState !== "visible") setTick((n) => n + 1);
      else readNow();
    }, LIVE_SECONDS * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- readNow only sets state and refreshes
  }, [on, tick]);

  return (
    <div className="flex items-center gap-3">
      <span className="flex items-center gap-2">
        <Switch id={id} checked={on} onCheckedChange={setOn} aria-describedby={`${id}-hint`} />
        <label htmlFor={id} className="text-sm">
          {live}
        </label>
        <span id={`${id}-hint`} className="sr-only">
          {liveHint.replace("{seconds}", String(LIVE_SECONDS))}
        </span>
      </span>
      {/* Live on: the ring is the refresh, a tap reads at once (owner 2026-12-09); the button waits */}
      {on ? (
        <button
          type="button"
          aria-label={label}
          disabled={pending}
          onClick={readNow}
          className="relative flex size-8 cursor-pointer items-center justify-center rounded-full outline-none after:absolute after:-inset-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
        >
          <LiveRing key={tick} busy={pending} />
        </button>
      ) : null}
      <Button variant="outline" size="sm" disabled={pending || on} onClick={readNow}>
        <RefreshCwIcon className={pending ? "animate-spin motion-reduce:animate-none" : undefined} />
        {label}
      </Button>
    </div>
  );
}

/**
 * Time to the next read: a ring that fills over LIVE_SECONDS, then starts again (owner 2026-12-09: "animate
 * live refresh like a progress spinner"); it spins while a read runs. Inside the quick-read button, which names it.
 * Under reduced motion only the track shows.
 */
function LiveRing({ busy }: { busy: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={busy ? "size-4 animate-spin text-primary motion-reduce:animate-none" : "size-4 -rotate-90 text-primary"}>
      <circle cx="10" cy="10" r="8" fill="none" strokeWidth="2.5" className="stroke-muted" />
      <circle
        cx="10"
        cy="10"
        r="8"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={busy ? "30 70" : "100"}
        stroke="currentColor"
        className="motion-reduce:hidden"
        style={busy ? undefined : { strokeDashoffset: 100, animation: `live-countdown ${LIVE_SECONDS}s linear forwards` }}
      />
    </svg>
  );
}
