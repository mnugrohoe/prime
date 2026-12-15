"use client";

import { useEffect, useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Messages } from "@/lib/i18n/messages";
import { hasPushSubscription, subscribePush, unsubscribePush } from "./push.actions";

// "Push on this phone" (R2.5, docs/02-DESIGN.md §3.12): this device only, apart from the alert toggles.
// The service worker is registered, and permission asked, only when the member turns it on.

type State = "checking" | "off" | "on" | "unsupported" | "install" | "denied";

/** The VAPID public key as the bytes `subscribe` wants. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function currentState(): Promise<State> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iPhone and iPad offer push only to an app on the Home Screen
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    return ios && !window.matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && (await hasPushSubscription(subscription.endpoint)) ? "on" : "off";
}

async function turnOn(publicKey: string): Promise<State> {
  if ((await Notification.requestPermission()) !== "granted") return Notification.permission === "denied" ? "denied" : "off";
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  // one left from another key pair would make subscribe fail
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  const json = subscription.toJSON();
  const result = await subscribePush(
    { endpoint: subscription.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" } },
    navigator.userAgent,
  );
  if (!result.ok) throw new Error(result.error.code);
  return "on";
}

async function turnOff(): Promise<State> {
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (subscription) {
    const result = await unsubscribePush(subscription.endpoint);
    if (!result.ok) throw new Error(result.error.code);
    await subscription.unsubscribe();
  }
  return "off";
}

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
