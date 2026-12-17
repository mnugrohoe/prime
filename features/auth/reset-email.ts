import "server-only";
import { originFrom } from "@/lib/app-url";
import { deliverEmail, sendEmail, type EmailResult } from "@/lib/email";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { createResetToken, createResetTokenWithin, listManagerEmails, RESET_MINUTES } from "@/features/users";

// The emails of F7. Plain helpers, not server actions: a browser must never be able to call them
// with an address of its choosing.

/**
 * The site's own address, for links in emails: from configuration (APP_URL, else Vercel's production address), never
 * from the request, because a forged Host header would put another site in a reset link (audit S2, 2026-12-17).
 */
async function origin(): Promise<string> {
  const configured = originFrom(process.env);
  if (!configured) throw new Error("APP_URL is not set: emails cannot link to the app");
  return configured;
}

/**
 * A new reset link by email; used by "Forgot password?" and by the Admin's "Send reset email". With `may`, the link is made
 * only when it allows one more given the last hour's links (counted with the new row, under a lock); false when it does not.
 */
export async function sendResetLink(
  user: { id: string; displayName: string; locale: string; email: string },
  may?: (sentAt: Date[], now: Date) => boolean,
): Promise<boolean> {
  // in the user's own language: this runs inside server actions, which have no locale segment
  const [{ auth }, token] = await Promise.all([messagesFor(user.locale), may ? createResetTokenWithin(user.id, may) : createResetToken(user.id)]);
  if (!token) return false;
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

/**
 * The login details of a member (owner 2026-12-06): the sign-in address, the username and a password,
 * asking them to change it after signing in. Sent when a member with an email is added, and by the
 * Admin's "Send login details". In the member's own language.
 */
export async function sendLoginDetails(
  user: { id: string; displayName: string; locale: string; email: string; username: string },
  password: string,
): Promise<EmailResult> {
  const { members } = await messagesFor(user.locale);
  const locale = hasLocale(user.locale) ? user.locale : defaultLocale;
  const base = await origin();
  return deliverEmail({
    to: user.email,
    userId: user.id,
    kind: "WELCOME",
    subject: members.loginEmail.subject,
    text: members.loginEmail.body
      // functions, not strings: a typed password may hold "$&" or "$1", which replace() would expand
      .replace("{name}", () => user.displayName)
      .replace("{link}", () => `${base}${localizePath(locale, "/login")}`)
      .replace("{username}", () => user.username)
      .replace("{password}", () => password)
      .replace("{security}", () => `${base}${localizePath(locale, "/settings/security")}`),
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
