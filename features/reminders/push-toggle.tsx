"use client";

import { useEffect, useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Messages } from "@/lib/i18n/messages";
import { currentState, turnOff, turnOn, type PushState } from "./push-client";

// "Push on this phone" (R2.5, docs/02-DESIGN.md §3.12): this device only, apart from the alert toggles.
// The service worker is registered, and permission asked, only when the member turns it on.

type State = PushState;

export function PushToggle({ publicKey, t }: { publicKey: string | null; t: Messages["settings"]["alerts"]["push"] }) {
  const [state, setState] = useState<State>("checking");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    currentState()
      .catch(() => "off" as const)
      .then((next) => {
        if (live) setState(next);
      });
    return () => {
      live = false;
    };
  }, []);

  const note = !publicKey ? t.notSetUp : failed ? t.failed : state === "unsupported" || state === "install" || state === "denied" ? t[state] : t.hint;

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border px-3 py-3">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor="push-device">{t.label}</Label>
        <p id="push-device-note" role="status" className={failed ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {note}
        </p>
      </div>
      <Switch
        id="push-device"
        aria-describedby="push-device-note"
        aria-busy={pending || state === "checking"}
        checked={state === "on"}
        disabled={!publicKey || pending || (state !== "on" && state !== "off")}
        onCheckedChange={(on) =>
          start(async () => {
            setFailed(false);
            try {
              setState(on ? await turnOn(publicKey!) : await turnOff());
            } catch {
              setFailed(true);
            }
          })
        }
      />
    </div>
  );
}
