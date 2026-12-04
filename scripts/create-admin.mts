// Creates the first Admin login in Supabase (step F4, docs/09-SETUP.md section 3).
// Run from the project root:
//
//   pnpm create-admin
//
// It asks for a username, a display name, an optional email and a password (hidden).
// The password is stored only as a bcrypt hash. It refuses to run when an Admin
// already exists: add other members from the Members screen instead.

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill .env.local first.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** Reads a line without echoing what is typed. */
async function askHidden(question: string): Promise<string> {
  stdout.write(question);
  const rl = createInterface({ input: stdin, output: stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void };
  out._writeToOutput = () => {};
  const answer = await rl.question("");
  rl.close();
  stdout.write("\n");
  return answer;
}

async function main() {
  // A plain select, not a count with head: true. A HEAD request answers 204 even
  // when the table does not exist, so a missing migration would go unnoticed.
  const { data: admins, error: readError } = await supabase.from("users").select("id").eq("role", "ADMIN").limit(1);
  if (readError) throw new Error(`Cannot read users (did you run the migration?): ${readError.message}`);
  if (admins.length) {
    throw new Error("An Admin already exists. Add other members from the Members screen.");
  }

  const rl = createInterface({ input: stdin, output: stdout });
  const username = (await rl.question("Username (3-32 chars: a-z 0-9 . _ -) [admin]: ")).trim().toLowerCase() || "admin";
  const displayName = (await rl.question("Display name [Admin]: ")).trim() || "Admin";
  const email = (await rl.question("Email for password reset and unlock requests (optional): ")).trim() || null;
  rl.close();

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("Invalid username.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email.");

  const password = await askHidden("Password (at least 8 characters): ");
  if (password.length < 8) throw new Error("The password needs at least 8 characters.");
  if ((await askHidden("Repeat the password: ")) !== password) throw new Error("The passwords do not match.");

  const { error } = await supabase.from("users").insert({
    username,
    display_name: displayName,
    password_hash: await bcrypt.hash(password, 12),
    role: "ADMIN",
    person: null,
    email,
    receive_email: Boolean(email),
  });
  if (error) throw new Error(`Could not create the Admin: ${error.message}`);
  console.log(`Admin "${username}" created.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  // exitCode, not process.exit(): exiting while a fetch handle closes crashes libuv on Windows
  process.exitCode = 1;
});
