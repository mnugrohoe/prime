import { hasPushSubscription, subscribePush, unsubscribePush } from "./push.actions";

// What both the Settings switch and the first-run prompt do with this device's push subscription (R2.5).
// The service worker is registered, and permission asked, only when the member turns it on.

export type PushState = "checking" | "off" | "on" | "unsupported" | "install" | "denied";

/** The VAPID public key as the bytes `subscribe` wants. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export async function currentState(): Promise<PushState> {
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

export async function turnOn(publicKey: string): Promise<PushState> {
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

export async function turnOff(): Promise<PushState> {
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (subscription) {
    const result = await unsubscribePush(subscription.endpoint);
    if (!result.ok) throw new Error(result.error.code);
    await subscription.unsubscribe();
  }
  return "off";
}

