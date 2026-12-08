import "server-only";
import nodemailer from "nodemailer";
import { readAppSettings } from "@/lib/app-settings";
import { recordLog } from "@/lib/app-log";
import { serverEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";

// Email through Gmail SMTP (F7, docs/13-INTEGRATIONS.md): the sender address, name and on/off switch
// are app settings (Settings → Email sender), the App Password is the GMAIL_APP_PASSWORD env value.
// Every send is written to notification_log, SENT or FAILED with a short reason; never a token or key.

export type EmailKind = "RESET" | "UNLOCK" | "DIGEST" | "INSTANT" | "TODO" | "OVERDUE" | "DATE" | "TEST" | "WELCOME";

export interface Email {
  to: string;
  subject: string;
  text: string;
  kind: EmailKind;
  /** The user the email is for, for the log. */
  userId: string | null;
}

async function log(email: Email, status: "SENT" | "FAILED", error: string | null) {
  try {
    await prisma().notification_log.create({ data: { user_id: email.userId, channel: "EMAIL", kind: email.kind, status, error } });
  } catch (insertError) {
    await recordLog("email.log", insertError instanceof Error ? insertError.message : String(insertError));
  }
}

export type EmailResult = { sent: true } | { sent: false; reason: string };

/** Sends one plain-text email. False when email is off, not set up, or the send failed (logged). */
export async function sendEmail(email: Email): Promise<boolean> {
  return (await deliverEmail(email)).sent;
}

/**
 * Sends one plain-text email and says why it failed: the switch is off, there is no sender, or the
 * SMTP error (at most 200 characters, never the password). For the Developer test email.
 */
export async function deliverEmail(email: Email): Promise<EmailResult> {
  let reason: string;
  try {
    const settings = await readAppSettings(["email_enabled", "email_sender_address", "email_sender_name"]);
    if (!settings.email_enabled || !settings.email_sender_address) {
      reason = "email is turned off or has no sender address";
    } else {
      const transport = nodemailer.createTransport({
        service: "gmail",
        auth: { user: settings.email_sender_address, pass: serverEnv("email").GMAIL_APP_PASSWORD },
      });
      await transport.sendMail({
        from: { name: settings.email_sender_name, address: settings.email_sender_address },
        to: email.to,
        subject: email.subject,
        text: email.text,
      });
      await log(email, "SENT", null);
      return { sent: true };
    }
  } catch (error) {
    reason = error instanceof Error ? error.message.slice(0, 200) : "send failed";
    await recordLog(`email.${email.kind.toLowerCase()}`, reason);
  }
  await log(email, "FAILED", reason);
  return { sent: false, reason };
}
