"use client";

import { useEffect, useState, useTransition } from "react";
import { BellRingIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Messages } from "@/lib/i18n/messages";
import { currentState, turnOn } from "./push-client";
import { NEVER_KEY, shouldAskPush, SNOOZE_KEY, snoozeUntil } from "./push-prompt.rules";

// The first-run prompt to allow notifications (owner 2026-12-15): a pop-up once per device a few seconds
// after the app opens. Allow is a tap, so the browser agrees to show its own permission dialog. Mounted by
// the app shell. On a phone it waits until the install guide has been seen.

// the key features/settings/install-guide.tsx sets for the tab's session while the guide is open
const GUIDE_OPEN_KEY = "prime.installGuide.open";
const DELAY_MS = 4000;

const installed = () => window.matchMedia("(display-mode: standalone)").matches;

export function PushPrompt({ publicKey, waitForGuide, t }: { publicKey: string | null; waitForGuide: boolean; t: Messages["settings"]["alerts"]["prompt"] }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!publicKey) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      const state = await currentState().catch(() => "unsupported" as const);
      const until = Number(localStorage.getItem(SNOOZE_KEY));
      const ask = shouldAskPush({
        state,
        now: Date.now(),
        snoozedUntil: until > 0 ? until : null,
        never: localStorage.getItem(NEVER_KEY) === "1",
        guidePending: waitForGuide && !installed() && sessionStorage.getItem(GUIDE_OPEN_KEY) === "1",
      });
      if (live && ask) setOpen(true);
    }, DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [publicKey, waitForGuide]);

  function later() {
    localStorage.setItem(SNOOZE_KEY, String(snoozeUntil(Date.now())));
    setOpen(false);
  }
  function never() {
    localStorage.setItem(NEVER_KEY, "1");
    setOpen(false);
  }
  function allow() {
    start(async () => {
      setFailed(false);
      try {
        const next = await turnOn(publicKey!);
        // blocked or dismissed in the browser's own dialog: ask again only after a week
        if (next !== "on") localStorage.setItem(SNOOZE_KEY, String(snoozeUntil(Date.now())));
        setOpen(false);
      } catch {
        setFailed(true);
      }
    });
  }

  if (!publicKey) return null;
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : later())}>
      <DialogContent closeLabel={t.later}>
        <BellRingIcon aria-hidden className="size-6 text-muted-foreground" />
        <DialogTitle>{t.title}</DialogTitle>
        <p className="text-sm text-muted-foreground">{t.body}</p>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t.failed}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button className="h-11 md:h-9" onClick={allow} disabled={pending}>
            {t.allow}
          </Button>
          <Button variant="outline" className="h-11 md:h-9" onClick={later} disabled={pending}>
            {t.later}
          </Button>
          <Button variant="ghost" className="h-11 md:h-9" onClick={never} disabled={pending}>
            {t.never}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
