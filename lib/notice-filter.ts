// Who still gets notices: a login without an Admin's lock. A lock from wrong passwords (the count at the limit)
// only holds back password sign-in, since anyone who knows a username can cause it (Cloudflare audit, 2026-12-17).

/** The same limit as MAX_FAILED_ATTEMPTS in features/auth/auth.rules.ts; a test keeps the two equal. */
export const WRONG_PASSWORD_LIMIT = 5;

/** A Prisma filter on users: no lock, or a lock from wrong passwords. */
export const withoutAdminLock = {
  OR: [{ locked_at: null }, { failed_attempts: { gte: WRONG_PASSWORD_LIMIT } }],
};
