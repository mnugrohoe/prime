import "server-only";
import bcrypt from "bcryptjs";
import { clearExpiredLock, clearFailedAttempts, findOwnCredentials, reserveLoginAttempt } from "@/features/users";
import { LOCK_MINUTES, MAX_FAILED_ATTEMPTS } from "./auth.rules";

/**
 * Checks the signed-in member's current password in Settings (a new password, a new reset email). A wrong one counts like a
 * wrong sign-in and locks the login for LOCK_MINUTES after MAX_FAILED_ATTEMPTS, so a stolen session cannot guess the password
 * without limit (Cloudflare audit F-93089d0d9e). The lock stops sign-ins and these checks; it does not end the session.
 */
export async function checkOwnPassword(userId: string, password: string): Promise<"ok" | "wrong" | "locked" | "gone"> {
  const own = await findOwnCredentials(userId);
  if (!own) return "gone";
  if (own.failedAttempts >= MAX_FAILED_ATTEMPTS) await clearExpiredLock(userId, MAX_FAILED_ATTEMPTS, new Date(Date.now() - LOCK_MINUTES * 60_000));
  // counted before the check, in one statement, as at sign-in: parallel guesses cannot all read the old count
  const reserved = await reserveLoginAttempt(userId, MAX_FAILED_ATTEMPTS);
  const right = await bcrypt.compare(password.slice(0, 200), own.passwordHash);
  if (!reserved) return "locked";
  if (!right) return reserved.setLock ? "locked" : "wrong";
  await clearFailedAttempts(userId);
  return "ok";
}
