// `pnpm create-admin`: the first Admin only (docs/09-SETUP.md section 3); refuses when one exists.

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import { scriptDb } from "./script-db.mts";

const db = scriptDb();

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
  const admin = await db.users.findFirst({ where: { role: "ADMIN" }, select: { id: true } }).catch((error: unknown) => {
    throw new Error(`Cannot read users (did you run the migrations?): ${error instanceof Error ? error.message.split("\n").at(-1) : String(error)}`);
  });
  if (admin) {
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

  await db.users.create({
    data: {
      username,
      display_name: displayName,
      password_hash: await bcrypt.hash(password, 12),
      role: "ADMIN",
      person: null,
      email,
      receive_email: Boolean(email),
    },
  });
  console.log(`Admin "${username}" created.`);
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    // exitCode, not process.exit(): exiting while a handle closes crashes libuv on Windows
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
