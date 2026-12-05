"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/features/auth";
import { sendResetLink } from "@/features/auth/reset-email";
import { findEmailOf } from "./reset.model";
import {
  EmailTakenError,
  endMemberSessions,
  insertMember,
  listMembers,
  lockMember,
  setMemberPassword,
  unlockMember,
  updateMember,
  UsernameTakenError,
  type Member,
} from "./user.model";
import {
  keepsAManager,
  memberChangesSchema,
  memberPasswordSchema,
  newMemberSchema,
  type MemberChangesValues,
  type NewMemberValues,
} from "./member.rules";

// Members (F8, docs/11-AUTH-SECURITY.md §1): Admins and Developers add logins, change roles, lock,
// unlock, set a new password and end sessions. Nobody changes their own role or locks themselves,
// and the household always keeps an unlocked Admin or Developer.

const BCRYPT_COST = 12;

type Result = ActionResult<null>;

function changed() {
  revalidatePath("/", "layout");
}

function takenFailure(error: unknown): Result | null {
  if (error instanceof UsernameTakenError) return fail("VALIDATION", "Username taken", { fields: { username: ["taken"] } });
  if (error instanceof EmailTakenError) return fail("VALIDATION", "Email taken", { fields: { email: ["taken"] } });
  return null;
}

/** The member, after the session check; NOT_FOUND when gone. */
async function target(id: string): Promise<{ all: Member[]; member: Member } | Result> {
  const all = await listMembers();
  const member = all.find((m) => m.id === id);
  return member ? { all, member } : fail("NOT_FOUND", "Member gone");
}

export async function createMember(input: NewMemberValues): Promise<Result> {
  await requireAdmin();
  const parsed = newMemberSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    await insertMember({
      username: data.username,
      displayName: data.displayName,
      role: data.role,
      person: data.person,
      email: data.email,
      passwordHash: await bcrypt.hash(data.password, BCRYPT_COST),
    });
    changed();
    return ok(null);
  } catch (error) {
    return takenFailure(error) ?? storageFailed("members.create", error);
  }
}

export async function saveMember(id: string, input: MemberChangesValues): Promise<Result> {
  const admin = await requireAdmin();
  const parsed = memberChangesSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    const { all, member } = found;
    const roleChanged = member.role !== data.role;
    if (roleChanged && id === admin.id) return fail("VALIDATION", "Own role", { fields: { role: ["self"] } });
    if (roleChanged && !keepsAManager(all.map((m) => (m.id === id ? { ...m, role: data.role } : m))))
      return fail("VALIDATION", "Last manager", { fields: { role: ["lastManager"] } });
    await updateMember(id, data, roleChanged);
    changed();
    return ok(null);
  } catch (error) {
    return takenFailure(error) ?? storageFailed("members.save", error);
  }
}

export async function setMemberLocked(id: string, locked: boolean): Promise<Result> {
  const admin = await requireAdmin();
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    if (locked) {
      if (id === admin.id) return fail("VALIDATION", "Own lock", { reason: "self" });
      if (!keepsAManager(found.all.map((m) => (m.id === id ? { ...m, locked: true } : m))))
        return fail("VALIDATION", "Last manager", { reason: "lastManager" });
      await lockMember(id);
    } else {
      await unlockMember(id, admin.id);
    }
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.setLocked", error);
  }
}

/** A new password typed by the Admin, to hand over in person until reset emails arrive (F7). */
export async function resetMemberPassword(id: string, password: string): Promise<Result> {
  await requireAdmin();
  const parsed = memberPasswordSchema.safeParse(password);
  if (!parsed.success) return fail("VALIDATION", "Password too short", { fields: { password: ["short"] } });
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    await setMemberPassword(id, await bcrypt.hash(parsed.data, BCRYPT_COST));
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.resetPassword", error);
  }
}

/** Emails the member a reset link (F7); the Admin never sees the password. */
export async function sendMemberReset(id: string): Promise<Result> {
  await requireAdmin();
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    const user = await findEmailOf(id);
    if (!user?.email) return fail("VALIDATION", "No email", { fields: { email: ["noEmail"] } });
    const sent = await sendResetLink({ id, displayName: user.displayName, locale: user.locale, email: user.email });
    if (!sent) return fail("STORAGE", "Reset email not sent");
    return ok(null);
  } catch (error) {
    return storageFailed("members.sendReset", error);
  }
}

/** Signs the login out everywhere (Q78). */
export async function endSessionsOf(id: string): Promise<Result> {
  await requireAdmin();
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    await endMemberSessions(id);
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.endSessions", error);
  }
}
