import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { prisma } from "./prisma";
import { serverEnv } from "./env";
import { recordLog } from "./app-log";
import { isGone } from "./push.rules";
import { withoutAdminLock } from "./notice-filter";

// Web Push (R2.5, docs/13-INTEGRATIONS.md §6): one function for every notice. Lock-screen text is short
// and generic (Q75). Every send is written to notification_log; an endpoint is as good as a password, so
// it is never logged.

export type PushKind = "UNLOCK" | "TEST" | "INSTANT" | "DIGEST" | "TODO";

export interface PushNotice {
  title: string;
  body: string;
  /** The page a tap opens, a path on this site. */
  url: string;
  /** Notices with one tag replace each other on a device instead of piling up; the kind by default. */
  tag?: string;
}

/** Who sends, for the push services (RFC 8292). The site, never a person's address. */
const SUBJECT = "https://primehome-app.vercel.app";
const TIMEOUT_MS = 10_000;
/** A push service keeps a notice this long for a phone that is off. */
const TTL_SECONDS = 24 * 60 * 60;

async function withTag(notice: (locale: string) => PushNotice | Promise<PushNotice>, locale: string, kind: PushKind): Promise<PushNotice> {
  const made = await notice(locale);
  return { ...made, tag: made.tag ?? kind.toLowerCase() };
}

/**
 * Sends to every subscribed device of the members, each in the member's own language. Locked logins and
 * devices whose session ended get nothing. Never throws for one device; a subscription the push service rejects as gone is removed.
 */
export async function sendPush(
  userIds: string[],
  notice: (locale: string) => PushNotice | Promise<PushNotice>,
  kind: PushKind,
): Promise<{ sent: number; failed: number }> {
  if (userIds.length === 0) return { sent: 0, failed: 0 };
  const rows = await prisma().push_subscriptions.findMany({
    // a device whose session ended gets nothing, also one a request that was running then saved after the revoke (Cloudflare audit X-13bc3f29be)
    where: { user_id: { in: userIds }, users: withoutAdminLock, OR: [{ session_id: null }, { sessions: { is: { revoked_at: null, expires_at: { gt: new Date() } } } }] },
    select: { id: true, user_id: true, endpoint: true, p256dh: true, auth: true, users: { select: { locale: true } } },
  });
  if (rows.length === 0) return { sent: 0, failed: 0 };
  const keys = serverEnv("push");
  const vapidDetails = { subject: SUBJECT, publicKey: keys.VAPID_PUBLIC_KEY, privateKey: keys.VAPID_PRIVATE_KEY };

  const results = await Promise.all(
    rows.map(async (row) => {
      let error: string | null = null;
      try {
        await sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(await withTag(notice, row.users.locale, kind)),
          { vapidDetails, timeout: TIMEOUT_MS, TTL: TTL_SECONDS },
        );
      } catch (failure) {
        const status = failure instanceof WebPushError ? failure.statusCode : undefined;
        error = status ? `status ${status}` : failure instanceof Error ? failure.name : "failed";
        if (isGone(status)) await prisma().push_subscriptions.deleteMany({ where: { id: row.id } });
      }
      try {
        await prisma().notification_log.create({
          data: { user_id: row.user_id, channel: "PUSH", kind, status: error ? "FAILED" : "SENT", error },
        });
      } catch (insertError) {
        await recordLog("push.log", insertError instanceof Error ? insertError.message : String(insertError));
      }
      return error === null;
    }),
  );
  const sent = results.filter(Boolean).length;
  return { sent, failed: results.length - sent };
}
