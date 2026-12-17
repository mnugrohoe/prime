import { z } from "zod";
import { atLeast, canAccess, roles, type Role } from "@/lib/roles";

// Pure rules of the Members screen (F8). No Supabase calls.

export const PASSWORD_MIN = 8;
export const loginPersonValues = ["Suami", "Istri", "Kids"] as const;

const person = z.preprocess((v) => (v === "" ? null : v), z.enum(loginPersonValues).nullable());
const email = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().toLowerCase().email().max(200).nullable(),
);

const memberFields = {
  displayName: z.string().trim().min(1).max(60),
  role: z.enum(roles),
  person,
  email,
};

/** A Member has a default person; Admins and Developers may have none (users_member_has_person). */
const personForRole = (m: { role: Role; person: string | null }) => m.role !== "MEMBER" || m.person !== null;

export const newMemberSchema = z
  .object({
    ...memberFields,
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]{3,32}$/),
    password: z.string().min(PASSWORD_MIN).max(200),
  })
  .refine(personForRole, { path: ["person"], message: "required" });

export const memberChangesSchema = z
  .object({ ...memberFields, receiveEmail: z.boolean() })
  .refine(personForRole, { path: ["person"], message: "required" });

/** Letters and digits that cannot be mistaken for each other when read from an email (no 0/O, 1/l/I). */
const PASSWORD_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * A temporary password for "Send login details": 12 characters from `random` bytes (crypto in the
 * action, fixed bytes in tests). Rejection sampling keeps every character equally likely.
 */
export function temporaryPassword(random: (size: number) => Uint8Array, length = 12): string {
  const limit = 256 - (256 % PASSWORD_ALPHABET.length);
  let out = "";
  while (out.length < length) {
    for (const byte of random(length * 2)) {
      if (byte < limit && out.length < length) out += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length];
    }
  }
  return out;
}

export const memberPasswordSchema = z.string().min(PASSWORD_MIN).max(200);

export type NewMemberValues = z.input<typeof newMemberSchema>;
export type MemberChangesValues = z.input<typeof memberChangesSchema>;

/**
 * The household must keep someone who can manage it: a change that would leave no unlocked Admin or
 * Developer is refused. `after` is every login as it would be after the change.
 */
export function keepsAManager(after: { role: Role; locked: boolean }[]): boolean {
  return after.some((m) => canAccess(m.role, "admin") && !m.locked);
}

/**
 * An Admin or Developer changes only logins at or below their own role (audit S3, 2026-12-17): an Admin
 * cannot edit, lock or set the password of a Developer, so an Admin login cannot take a Developer's over.
 * Signing a higher login out and emailing it a reset link to its own address stay open to every manager.
 */
export function canManage(actor: Role, target: Role): boolean {
  return atLeast(actor, target);
}

/** The roles `actor` may give: none above their own, so only a Developer makes a Developer (owner 2026-12-17, Cloudflare audit F-b1cd0a7c12). */
export function rolesToGive(actor: Role): Role[] {
  return roles.filter((role) => canManage(actor, role));
}
