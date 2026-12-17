"use server";

import bcrypt from "bcryptjs";
import { after } from "next/server";
import { recordLog } from "@/lib/app-log";
import { findResetTarget, resetPasswordWithToken } from "@/features/users";
import { mayResendReset } from "./auth.rules";
import { sendResetLink } from "./reset-email";

// Forgot password and reset (F7, docs/11-AUTH-SECURITY.md §5). The request answers the same whether
// the email exists or not; the link works once, for 60 minutes; the reset ends every session (Q78).

const BCRYPT_COST = 12;

export type ForgotState = "SENT" | null;

export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  // a username or an email (owner 2026-12-06); the link goes to the login's own address
  const login = String(formData.get("login") ?? "").trim().slice(0, 200);
  if (!login) return "SENT";
  // looked up and sent after the answer, so the answer takes as long for a login that exists as for one that does not
  // (Cloudflare audit F-a9bddca892)
  after(async () => {
    try {
      const user = await findResetTarget(login);
      // a few links an hour at most, so the form cannot flood a mailbox; the answer stays "sent" (S4). The count and the new link
      // are one step, so requests sent at once cannot all pass it (Cloudflare audit F-4e618e2f7d)
      if (user) await sendResetLink(user, mayResendReset);
    } catch (error) {
      // the answer is the same either way, so a storage error cannot reveal whether the address exists
      await recordLog("auth.forgot", error instanceof Error ? error.message : String(error));
    }
  });
  return "SENT";
}

export type ResetError = "short" | "mismatch" | "invalid" | "storage";
/** After a save: the error, or the username whose password changed, for the success screen. */
export type ResetState = { error: ResetError } | { done: string } | null;

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8 || password.length > 200) return { error: "short" };
  if (password !== formData.get("confirm")) return { error: "mismatch" };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return { error: "invalid" };
  let done: string | null;
  try {
    done = await resetPasswordWithToken(token, await bcrypt.hash(password, BCRYPT_COST));
  } catch (error) {
    await recordLog("auth.reset", error instanceof Error ? error.message : String(error));
    return { error: "storage" };
  }
  if (!done) return { error: "invalid" };
  // no redirect: the page says it worked, for which login, and offers Sign in (owner 2026-12-06)
  return { done };
}
