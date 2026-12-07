import { z } from "zod";
import { canAccess, roles, type Access, type Role } from "@/lib/roles";

// API keys (owner request 2026-12-07, docs/18-REST-API.md §2). Pure, so the rules are tested without a
// database. A key is `prime_` and 40 random base62 characters (about 238 bits). Only its SHA-256 is
// stored, with the first characters to tell keys apart; the key itself is shown once, when made.

export const KEY_PREFIX = "prime_";
const SECRET_LENGTH = 40;
/** What the list shows: `prime_` and the first 6 characters of the secret. */
const SHOWN = KEY_PREFIX.length + 6;
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export const keyAccesses = ["read", "write"] as const;
export type KeyAccess = (typeof keyAccesses)[number];

/**
 * How long a new key lasts (owner 2026-12-07: "time is very relative"): any amount of minutes, hours
 * or days from 5 minutes to 10 years, or never. The form offers presets and a custom amount.
 */
export const lifetimeUnits = ["minutes", "hours", "days"] as const;
export type LifetimeUnit = (typeof lifetimeUnits)[number];
export type KeyLifetime = "never" | { amount: number; unit: LifetimeUnit };

const unitMs: Record<LifetimeUnit, number> = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 };
const MIN_LIFETIME_MS = 5 * unitMs.minutes;
const MAX_LIFETIME_MS = 3650 * unitMs.days;

/** The presets the form lists before "Custom". */
export const lifetimePresets = {
  "1h": { amount: 1, unit: "hours" },
  "1d": { amount: 1, unit: "days" },
  "7d": { amount: 7, unit: "days" },
  "30d": { amount: 30, unit: "days" },
  "90d": { amount: 90, unit: "days" },
  "365d": { amount: 365, unit: "days" },
  never: "never",
} as const satisfies Record<string, KeyLifetime>;
export type LifetimePreset = keyof typeof lifetimePresets;

export const lifetimeSchema = z.union([
  z.literal("never"),
  z
    .object({ amount: z.number().int().positive(), unit: z.enum(lifetimeUnits) })
    .refine((l) => l.amount * unitMs[l.unit] >= MIN_LIFETIME_MS, { message: "short" })
    .refine((l) => l.amount * unitMs[l.unit] <= MAX_LIFETIME_MS, { message: "long" }),
]);

/**
 * A new key from `random` (crypto.randomBytes in the action). Bytes of 248 and up are skipped, so each
 * of the 62 characters is equally likely (248 = 4 × 62).
 */
export function generateKey(random: (size: number) => Uint8Array): string {
  let secret = "";
  while (secret.length < SECRET_LENGTH) {
    for (const byte of random(SECRET_LENGTH * 2)) {
      if (byte >= 248) continue;
      secret += BASE62[byte % 62];
      if (secret.length === SECRET_LENGTH) break;
    }
  }
  return KEY_PREFIX + secret;
}

/** The start of a key, kept for the list. */
export function shownPart(key: string): string {
  return key.slice(0, SHOWN);
}

/** True for text shaped like a key, checked before any lookup. */
export function looksLikeKey(text: string): boolean {
  return new RegExp(`^${KEY_PREFIX}[0-9A-Za-z]{${SECRET_LENGTH}}$`).test(text);
}

/** The key in an `Authorization: Bearer` or `X-API-Key` header; null when neither holds one. */
export function keyFromHeaders(authorization: string | null, apiKey: string | null): string | null {
  const bearer = authorization?.match(/^Bearer\s+(\S+)\s*$/i)?.[1];
  const key = bearer ?? apiKey?.trim() ?? null;
  return key && looksLikeKey(key) ? key : null;
}

/** The access a role stands for: what someone needs to hand that role on. */
const roleAccess = { DEVELOPER: "developer", ADMIN: "admin", MEMBER: "member" } as const satisfies Record<Role, Access>;

/** The roles someone may give a key: their own and the ones below it. */
export function grantableRoles(own: Role): Role[] {
  return roles.filter((role) => canAccess(own, roleAccess[role]));
}

/**
 * The role a request with a key acts as: the key's role, but never above what its maker has now. A
 * maker who was moved down to Member takes their Admin keys down too.
 */
export function effectiveRole(keyRole: Role, makerRole: Role): Role {
  return grantableRoles(makerRole).includes(keyRole) ? keyRole : makerRole;
}

/** Who sees every key, not only their own: Admins and Developers. */
export function seesAllKeys(role: Role): boolean {
  return canAccess(role, "admin");
}

/** Your own key; or, for an Admin or Developer, anyone's key at or below their role. */
export function canRevoke(user: { id: string; role: Role }, key: { createdBy: string; role: Role }): boolean {
  return key.createdBy === user.id || (seesAllKeys(user.role) && grantableRoles(user.role).includes(key.role));
}

export function expiresAt(now: Date, lifetime: KeyLifetime): Date | null {
  return lifetime === "never" ? null : new Date(now.getTime() + lifetime.amount * unitMs[lifetime.unit]);
}

export type KeyState = "active" | "expired" | "revoked";

export function keyState(key: { revokedAt: Date | null; expiresAt: Date | null }, now: Date): KeyState {
  if (key.revokedAt) return "revoked";
  if (key.expiresAt && key.expiresAt <= now) return "expired";
  return "active";
}

export const newKeySchema = z.object({
  name: z.string().trim().min(1).max(60),
  role: z.enum(roles),
  access: z.enum(keyAccesses),
  lifetime: lifetimeSchema,
});

export type NewKeyValues = z.input<typeof newKeySchema>;
