"use server";

import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { prisma } from "@/lib/prisma";
import { sendPush } from "@/lib/push";
import { readSessionCookie } from "@/lib/session";
import { subscriptionSchema, type SubscriptionInput } from "@/lib/push.rules";
import { requireAccess, requireSession } from "@/features/auth";

// This device's push subscription (R2.5). One row per endpoint: a phone that another member signs in on
// and turns push on moves to that member.

export async function subscribePush(input: SubscriptionInput, userAgent: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const { endpoint, keys } = parsed.data;
  const row = { user_id: user.id, session_id: (await readSessionCookie())?.sid ?? null, p256dh: keys.p256dh, auth: keys.auth, user_agent: String(userAgent).slice(0, 300) };
  try {
    await prisma().push_subscriptions.upsert({ where: { endpoint }, create: { endpoint, ...row }, update: row });
    return ok(null);
  } catch (error) {
    return storageFailed("push.subscribe", error);
  }
}

export async function unsubscribePush(endpoint: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  try {
    await prisma().push_subscriptions.deleteMany({ where: { endpoint: String(endpoint), user_id: user.id } });
    return ok(null);
  } catch (error) {
    return storageFailed("push.unsubscribe", error);
  }
}

/** Whether this device's subscription is stored for the signed-in member. */
export async function hasPushSubscription(endpoint: string): Promise<boolean> {
  const user = await requireSession();
  return (await prisma().push_subscriptions.count({ where: { endpoint: String(endpoint), user_id: user.id } })) > 0;
}

/**
 * Developer: a test notice to your own devices (Settings → Developer). `sample` "unlock" sends the words
 * of the real notice an Admin gets when someone asks to be unlocked, to see how it reads on a lock screen.
 */
export async function sendTestPush(sample: "plain" | "unlock" = "plain"): Promise<ActionResult<{ sent: number; failed: number }>> {
  const user = await requireAccess("developer");
  try {
    return ok(
      await sendPush(
        [user.id],
        async (locale) => {
          const { settings, auth } = await messagesFor(locale);
          const to = (path: string) => localizePath(hasLocale(locale) ? locale : defaultLocale, path);
          return sample === "unlock"
            ? { title: "Prime", body: auth.unlock.push, url: to("/settings/members") }
            : { title: "Prime", body: settings.developer.testPush.body, url: to("/notifications") };
        },
        "TEST",
      ),
    );
  } catch (error) {
    console.error(`[push] test failed: ${error instanceof Error ? error.message : String(error)}`);
    return fail("STORAGE", "Push failed");
  }
}
