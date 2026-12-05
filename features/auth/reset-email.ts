import "server-only";
import { headers } from "next/headers";
import { sendEmail } from "@/lib/email";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { createResetToken, listManagerEmails, RESET_MINUTES } from "@/features/users";

// The emails of F7. Plain helpers, not server actions: a browser must never be able to call them
// with an address of its choosing.

/** The site's own address, for links in emails, from the request (works on Vercel and locally). */
async function origin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** A new reset link by email; used by "Forgot password?" and by the Admin's "Send reset email". */
export async function sendResetLink(user: { id: string; displayName: string; locale: string; email: string }): Promise<boolean> {
  // in the user's own language: this runs inside server actions, which have no locale segment
  const [{ auth }, token] = await Promise.all([messagesFor(user.locale), createResetToken(user.id)]);
  const locale = hasLocale(user.locale) ? user.locale : defaultLocale;
  const link = `${await origin()}${localizePath(locale, "/reset-password")}?token=${token}`;
  return sendEmail({
    to: user.email,
    userId: user.id,
    kind: "RESET",
    subject: auth.reset.email.subject,
    text: auth.reset.email.body
      .replace("{name}", user.displayName)
      .replace("{link}", link)
      .replace("{minutes}", String(RESET_MINUTES)),
  });
}

/** Tells every Admin and Developer with an email that a locked login asked to be unlocked (F6, Q79). */
export async function emailUnlockRequest(username: string): Promise<void> {
  const [managers, base] = await Promise.all([listManagerEmails(), origin()]);
  await Promise.all(
    managers.map(async (manager) => {
      // each manager reads it in their own language
      const { auth } = await messagesFor(manager.locale);
      const link = `${base}${localizePath(hasLocale(manager.locale) ? manager.locale : defaultLocale, "/settings/members")}`;
      return sendEmail({
        to: manager.email,
        userId: manager.id,
        kind: "UNLOCK",
        subject: auth.unlock.email.subject.replace("{username}", username),
        text: auth.unlock.email.body.replace("{username}", username).replace("{link}", link),
      });
    }),
  );
}
