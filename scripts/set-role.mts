// `pnpm set-role <username> <DEVELOPER|ADMIN|MEMBER>`: changes a login's role (lib/roles.ts) until the
// Members screen (F8) does it. Raises session_version, so that user signs in again with the new role.
// A MEMBER needs a default person; set it in Supabase first if the login has none.

import { createClient } from "@supabase/supabase-js";

const roles = ["DEVELOPER", "ADMIN", "MEMBER"];
const [username, role] = process.argv.slice(2);
if (!username || !roles.includes(role ?? "")) {
  console.error(`Usage: pnpm set-role <username> <${roles.join("|")}>`);
  process.exit(1);
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill .env.local first.");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: user, error: readError } = await supabase
  .from("users")
  .select("id, role, session_version")
  .eq("username", username.trim().toLowerCase())
  .maybeSingle<{ id: string; role: string; session_version: number }>();
if (readError) throw new Error(readError.message);
if (!user) {
  console.error(`No login named "${username}".`);
  process.exit(1);
}
if (user.role === role) {
  console.log(`${username} is already ${role}.`);
  process.exit(0);
}
const { error } = await supabase
  .from("users")
  .update({ role, session_version: user.session_version + 1 })
  .eq("id", user.id);
if (error) throw new Error(error.message);
console.log(`${username}: ${user.role} -> ${role}. They sign in again.`);
