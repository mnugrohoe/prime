import "server-only";
import { listImportantDates } from "@/features/important-dates";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { toIsoDay, todayIn } from "@/lib/dates";
import { defaultLocale, hasLocale, intlLocales, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { sendPush } from "@/lib/push";
import { DIGEST_WINDOW_MS, digestCounts } from "./reminder.rules";
import { withoutAdminLock } from "@/lib/notice-filter";

// The lunch digest (R2.6, Q103): one push and one email per member, from the open reminder rows, which
// the job refreshes first so a bill paid this morning is not sent. The push says only how many (Q75);
// the email lists them. Safe to run twice: a member who got a digest in the last 20 hours is skipped.

const JOB_TIME_ZONE = "Asia/Jakarta";

export async function sendDigests(origin: string, now: Date = new Date()): Promise<{ open: number; push: number; email: number; skipped: number }> {
  const rows = await prisma().reminders.findMany({ where: { status: "PENDING" }, orderBy: [{ due_date: "asc" }, { title: "asc" }] });
  if (rows.length === 0) return { open: 0, push: 0, email: 0, skipped: 0 };
  const today = toIsoDay(todayIn(JOB_TIME_ZONE, now));
  const chosen = new Map((await listImportantDates()).map((d) => [d.appId, d.userIds]));
  /** What this member is told about: every bill, card and service, and the dates that name them. */
  const itemsFor = (userId: string) =>
    rows
      .filter((row) => row.source_type !== "IMPORTANT_DATE" || chosen.get(row.source_id)?.includes(userId))
      .map((row) => ({ title: row.title, day: toIsoDay(row.due_date) }));

  const members = await prisma().users.findMany({
    where: { AND: [withoutAdminLock, { OR: [{ receive_push: true }, { receive_email: true, email: { not: null } }] }] },
    select: { id: true, email: true, locale: true, receive_push: true, receive_email: true },
  });
  const recent = await prisma().notification_log.findMany({
    where: { kind: "DIGEST", status: "SENT", sent_at: { gte: new Date(now.getTime() - DIGEST_WINDOW_MS) }, user_id: { in: members.map((m) => m.id) } },
    select: { user_id: true, channel: true },
  });
  const got = (id: string, channel: "PUSH" | "EMAIL") => recent.some((r) => r.user_id === id && r.channel === channel);

  let skipped = 0;
  const pushTo = members.filter((m) => m.receive_push && !got(m.id, "PUSH"));
  let pushedCount = 0;
  for (const member of pushTo) {
    const mine = itemsFor(member.id);
    if (mine.length === 0) continue;
    const counts = digestCounts(mine.map((i) => i.day), today);
    const pushed = await sendPush(
      [member.id],
      async (locale) => {
        const { pushText } = await messagesFor(locale);
        return { title: "Prime", body: pushText.digest.replace("{overdue}", String(counts.overdue)).replace("{today}", String(counts.today)).replace("{soon}", String(counts.soon)), url: localizePath(hasLocale(locale) ? locale : defaultLocale, "/notifications") };
    },
      "DIGEST",
    );
    pushedCount += pushed.sent;
  }

  let emailed = 0;
  for (const member of members) {
    if (!member.receive_email || !member.email) continue;
    if (got(member.id, "EMAIL")) {
      skipped += 1;
      continue;
    }
    const items = itemsFor(member.id);
    if (items.length === 0) continue;
    const { pushText } = await messagesFor(member.locale);
    const locale = hasLocale(member.locale) ? member.locale : defaultLocale;
    const date = new Intl.DateTimeFormat(intlLocales[locale], { day: "numeric", month: "short", timeZone: "UTC" });
    const section = (heading: string, list: typeof items) =>
      list.length ? `${heading}\n${list.map((i) => `- ${pushText.digestLine.replace("{title}", i.title).replace("{date}", date.format(new Date(`${i.day}T00:00:00Z`)))}`).join("\n")}\n` : "";
    const text = [
      pushText.digestIntro,
      "",
      section(pushText.digestOverdue, items.filter((i) => i.day < today)),
      section(pushText.digestToday, items.filter((i) => i.day === today)),
      section(pushText.digestSoon, items.filter((i) => i.day > today)),
      `${origin}${localizePath(locale, "/notifications")}`,
    ].join("\n");
    if (await sendEmail({ to: member.email, subject: pushText.digestSubject, text, kind: "DIGEST", userId: member.id })) emailed += 1;
  }
  return { open: rows.length, push: pushedCount, email: emailed, skipped: skipped + (members.filter((m) => m.receive_push).length - pushTo.length) };
}
