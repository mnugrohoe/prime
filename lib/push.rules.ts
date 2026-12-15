import { z } from "zod";

// Pure rules of Web Push (R2.5). A subscription's endpoint is a URL the server will POST to, so only the
// browsers' own push services are accepted.

const PUSH_HOSTS = ["fcm.googleapis.com", "android.googleapis.com", ".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"];

export function isPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.some((host) => (host.startsWith(".") ? url.hostname.endsWith(host) : url.hostname === host));
  } catch {
    return false;
  }
}

/** What the browser's `PushSubscription.toJSON()` gives. */
export const subscriptionSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export type SubscriptionInput = z.input<typeof subscriptionSchema>;

/** The push service no longer knows the subscription: it is removed (10: 3.3 #11). */
export function isGone(status: number | undefined): boolean {
  return status === 404 || status === 410;
}
