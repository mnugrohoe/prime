"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { recordLog } from "@/lib/app-log";
import { defaultLocale, hasLocale, localizePath, type Locale } from "@/lib/i18n/config";
import { findUserByEmail, resetPasswordWithToken } from "@/features/users";
import { sendResetLink } from "./reset-email";

// Forgot password and reset (F7, docs/11-AUTH-SECURITY.md §5). The request answers the same whether
// the email exists or not; the link works once, for 60 minutes; the reset ends every session (Q78).

const BCRYPT_COST = 12;

function localeFrom(value: FormDataEntryValue | null): Locale {
  const v = typeof value === "string" ? value : undefined;
  return hasLocale(v) ? v : defaultLocale;
}

export type ForgotState = "SENT" | null;

export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const parsed = z.email().max(200).safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return "SENT";
  try {
    const user = await findUserByEmail(parsed.data);
    if (user) await sendResetLink({ ...user, email: parsed.data });
  } catch (error) {
    // the answer stays the same, so a storage error cannot reveal whether the address exists
    await recordLog("auth.forgot", error instanceof Error ? error.message : String(error));
  }
  return "SENT";
}

export type ResetError = "short" | "mismatch" | "invalid" | "storage";
export type ResetState = { error: ResetError } | null;

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8 || password.length > 200) return { error: "short" };
  if (password !== formData.get("confirm")) return { error: "mismatch" };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return { error: "invalid" };
  let done: boolean;
  try {
    done = await resetPasswordWithToken(token, await bcrypt.hash(password, BCRYPT_COST));
  } catch (error) {
    await recordLog("auth.reset", error instanceof Error ? error.message : String(error));
    return { error: "storage" };
  }
  if (!done) return { error: "invalid" };
  redirect(`${localizePath(localeFrom(formData.get("locale")), "/login")}?reset=1`);
}
