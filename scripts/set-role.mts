// `pnpm set-role <username> <DEVELOPER|ADMIN|MEMBER>`: changes a login's role (lib/roles.ts) until the
// Members screen (F8) does it. Raises session_version, so that user signs in again with the new role.
// A MEMBER needs a default person; set it in Supabase first if the login has none.

import { scriptDb } from "./script-db.mts";

const roles = ["DEVELOPER", "ADMIN", "MEMBER"];
const [username, role] = process.argv.slice(2);
if (!username || !roles.includes(role ?? "")) {
  console.error(`Usage: pnpm set-role <username> <${roles.join("|")}>`);
  process.exit(1);
}

const db = scriptDb();
try {
  const user = await db.users.findUnique({
    where: { username: username.trim().toLowerCase() },
    select: { id: true, role: true, session_version: true },
  });
  if (!user) {
    console.error(`No login named "${username}".`);
    process.exitCode = 1;
  } else if (user.role === role) {
    console.log(`${username} is already ${role}.`);
  } else {
    await db.users.update({ where: { id: user.id }, data: { role: role!, session_version: user.session_version + 1 } });
    console.log(`${username}: ${user.role} -> ${role}. They sign in again.`);
  }
} finally {
  await db.$disconnect();
}
