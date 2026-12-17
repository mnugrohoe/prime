import "server-only";
import { prisma } from "@/lib/prisma";
import { recordLog } from "@/lib/app-log";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { sendPush } from "@/lib/push";
import { instantCutoff, withoutRecent } from "./instant-push.rules";
import { withoutAdminLock } from "@/lib/notice-filter";

// The instant notice (R2.8, Q71, Q75): once a transaction is saved, every other member with push and
// the instant notice on gets one generic line, never an amount or a name. It runs after the response, so
// a save is no slower; a failure is only logged. A bulk save or an import is one notice, not one per row, and a member told in the last 10 minutes
// is not told again (instant-push.rules.ts).

export async function pushInstant(actorId: string): Promise<void> {
  try {
    const members = await prisma().users.findMany({
      where: { id: { not: actorId }, ...withoutAdminLock, receive_push: true, instant_push: true },
      select: { id: true },
    });
    // one notice per member per window: a second and third transaction in a row are not told again
    const recent = await prisma().notification_log.findMany({
      where: { kind: "INSTANT", status: "SENT", user_id: { in: members.map((m) => m.id) }, sent_at: { gte: instantCutoff(new Date()) } },
      distinct: ["user_id"],
      select: { user_id: true },
    });
    await sendPush(
      withoutRecent(
        members.map((m) => m.id),
        new Set(recent.flatMap((r) => (r.user_id ? [r.user_id] : []))),
      ),
      async (locale) => {
        const { pushText } = await messagesFor(locale);
        return { title: "Prime", body: pushText.instant, url: localizePath(hasLocale(locale) ? locale : defaultLocale, "/transactions") };
      },
      "INSTANT",
    );
  } catch (error) {
    await recordLog("push.instant", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
}
