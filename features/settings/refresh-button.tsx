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
  const id = useId();

  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => {
      // a hidden tab waits; it reads again when it is looked at
      if (document.visibilityState === "visible") startTransition(() => router.refresh());
    }, LIVE_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [on, router]);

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
      <Button variant="outline" size="sm" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCwIcon className={pending ? "animate-spin motion-reduce:animate-none" : undefined} />
        {label}
      </Button>
    </div>
  );
}
