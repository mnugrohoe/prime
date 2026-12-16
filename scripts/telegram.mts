// `pnpm telegram <command>`: the Telegram bot's webhook, from this computer (C6, Q126).
//   poll [url]   development: no public address needed. Removes the webhook, then asks Telegram for updates and hands each one
//                to the local app's /api/telegram with the webhook secret (default http://localhost:3000/api/telegram).
//   set <url>    production or a tunnel: registers https://<host>/api/telegram as the webhook, with the secret.
//   delete       removes the webhook.   info   shows the webhook's state (never the token).
// The token and the secret come from .env.local (server env vars). They are never printed; info checks the token's shape.

import { readFileSync } from "node:fs";

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const [command = "info", argument] = process.argv.slice(2);

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is not set in .env.local.");
  process.exit(1);
}

async function call(method: string, body: Record<string, unknown> = {}, timeoutMs = 15_000): Promise<{ ok: boolean; result?: unknown; description?: string; error_code?: number }> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return (await response.json()) as { ok: boolean; result?: unknown; description?: string; error_code?: number };
  } catch {
    // no URL in the message: it holds the token
    return { ok: false, description: "the call to Telegram failed" };
  }
}

/** What is wrong with the token's shape, never the token itself. A BotFather token is "<bot id>:<35 letters, digits, _ or ->". */
function tokenProblems(value: string): string[] {
  const problems: string[] = [];
  if (value !== value.trim()) problems.push("it has a space or a line break before or after it");
  const bare = value.trim();
  if (/^["'`]|["'`]$/.test(bare)) problems.push("it is wrapped in quote marks that were kept");
  if (/^bot/i.test(bare)) problems.push('it starts with "bot": put only the token, the app adds "bot" itself');
  if (/^https?:/i.test(bare)) problems.push("it is a whole URL: put only the token");
  if (/\s/.test(bare)) problems.push("it has a space inside it");
  if (/[^\x20-\x7e]/.test(bare)) problems.push("it has an invisible or non-ASCII character (often from copying on a phone)");
  if (!/^\d+:/.test(bare)) problems.push('it does not start with the bot id and a colon, like "123456789:"');
  else if (!/^\d{6,12}:[A-Za-z0-9_-]{35}$/.test(bare)) problems.push(`the part after the colon should be 35 characters; it is ${bare.length - bare.indexOf(":") - 1}`);
  return problems;
}

/** The value of a key in .env.local as written there, to see whether another value (the system's) is the one in use. */
function fileValues(key: string): string[] {
  try {
    return readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .filter((line) => new RegExp(`^\\s*(export\\s+)?${key}\\s*=`).test(line))
      .map((line) => {
        const value = line.slice(line.indexOf("=") + 1).trim();
        const quoted = /^(["'`])(.*)\1$/.exec(value);
        return quoted ? quoted[2] : value.replace(/\s+#.*$/, "");
      });
  } catch {
    return [];
  }
}

if (command === "info") {
  const problems = tokenProblems(token);
  console.log(`token: ${token.length} characters, ${problems.length === 0 ? "the shape looks right" : "problem: " + problems.join("; ")}`);
  const written = fileValues("TELEGRAM_BOT_TOKEN");
  if (written.length > 1) console.log(`token: .env.local has TELEGRAM_BOT_TOKEN ${written.length} times; keep one`);
  if (written.length > 0 && !written.includes(token.trim())) console.log("token: the one in use is not the one in .env.local; a TELEGRAM_BOT_TOKEN set in Windows or the terminal wins over the file. Remove that one or reopen the terminal");
  if (secret && !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) console.log("secret: TELEGRAM_WEBHOOK_SECRET may use only letters, digits, _ and -; Telegram refuses it otherwise");
  const me = await call("getMe");
  const hook = await call("getWebhookInfo");
  const who = me.result as { username?: string } | undefined;
  const info = hook.result as { url?: string; pending_update_count?: number; last_error_message?: string } | undefined;
  const why = me.error_code === 401 ? " (Telegram does not know this token: it was revoked or regenerated in BotFather, or a character was copied wrong)" : me.error_code === 404 ? " (the address was malformed: check the token's shape above)" : "";
  console.log(`bot: ${who?.username ? "@" + who.username : `${me.description ?? "unknown"}${why}`}`);
  console.log(`webhook: ${info?.url ? info.url : "none"}, pending ${info?.pending_update_count ?? 0}${info?.last_error_message ? `, last error: ${info.last_error_message}` : ""}`);
} else if (command === "delete") {
  console.log((await call("deleteWebhook")).ok ? "webhook removed" : "could not remove it");
} else if (command === "set") {
  if (!argument?.startsWith("https://")) {
    console.error("Give the public https address of the app, for example: pnpm telegram set https://your-app.vercel.app");
    process.exit(1);
  }
  if (!secret) {
    console.error("TELEGRAM_WEBHOOK_SECRET is not set in .env.local.");
    process.exit(1);
  }
  const url = `${argument.replace(/\/+$/, "")}/api/telegram`;
  const done = await call("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  console.log(done.ok ? `webhook set to ${url}` : `could not set it: ${done.description}`);
} else if (command === "poll") {
  if (!secret) {
    console.error("TELEGRAM_WEBHOOK_SECRET is not set in .env.local.");
    process.exit(1);
  }
  const target = argument ?? "http://localhost:3000/api/telegram";
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(target)) {
    console.error("poll only forwards to this computer (localhost).");
    process.exit(1);
  }
  await call("deleteWebhook");
  console.log(`polling Telegram, forwarding to ${target}. Ctrl+C stops.`);
  let offset = 0;
  for (;;) {
    const got = await call("getUpdates", { offset, timeout: 25, allowed_updates: ["message", "callback_query"] }, 40_000);
    if (!got.ok) {
      await new Promise((done) => setTimeout(done, 3_000));
      continue;
    }
    for (const update of got.result as { update_id: number }[]) {
      offset = update.update_id + 1;
      await fetch(target, { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify(update) }).catch(() => undefined);
    }
  }
} else {
  console.error("Commands: info, poll [localhost url], set <https url>, delete");
  process.exit(1);
}
