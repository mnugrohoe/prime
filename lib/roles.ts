// Roles and what each may open (owner request 2026-12-05). Pure, shared by the sidebar (client),
// the session token (proxy) and the server checks.
//
// DEVELOPER: builds and runs Prime. Everything an Admin can do, plus the design draft and
//            Settings → Developer (debug mode, error log, job runs).
// ADMIN:     manages the household: spreadsheets, email sender, data export, members.
// MEMBER:    records and reads the household's money and home.

export const roles = ["DEVELOPER", "ADMIN", "MEMBER"] as const;
export type Role = (typeof roles)[number];

/** Who a page or menu item is for: every signed-in user, Admins (and Developers), or Developers only. */
export type Access = "member" | "admin" | "developer";

const rank: Record<Role, number> = { MEMBER: 0, ADMIN: 1, DEVELOPER: 2 };
const needed: Record<Access, number> = { member: 0, admin: 1, developer: 2 };

export function canAccess(role: Role, access: Access): boolean {
  return rank[role] >= needed[access];
}

/** True when `role` is the same as or above `other` (Developer > Admin > Member). */
export function atLeast(role: Role, other: Role): boolean {
  return rank[role] >= rank[other];
}

/** A stored value that is not a known role is read as MEMBER, the least access. */
export function toRole(value: unknown): Role {
  return (roles as readonly unknown[]).includes(value) ? (value as Role) : "MEMBER";
}
