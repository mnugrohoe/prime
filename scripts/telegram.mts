// `pnpm telegram <command>`: the Telegram bot's webhook, from this computer (C6, Q126).
//   poll [url]   development: no public address needed. Removes the webhook, then asks Telegram for updates and hands each one
//                to the local app's /api/telegram with the webhook secret (default http://localhost:3000/api/telegram).
//   set <url>    production or a tunnel: registers https://<host>/api/telegram as the webhook, with the secret.
//   delete       removes the webhook.   info   shows the webhook's state (never the token).
// The token and the secret come from .env.local (server env vars). They are never printed.

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const [command = "info", argument] = process.argv.slice(2);

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is not set in .env.local.");
  process.exit(1);
}

async function call(method: string, body: Record<string, unknown> = {}, timeoutMs = 15_000): Promise<{ ok: boolean; result?: unknown; description?: string }> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return (await response.json()) as { ok: boolean; result?: unknown; description?: string };
  } catch {
    // no URL in the message: it holds the token
    return { ok: false, description: "the call to Telegram failed" };
  }
}

if (command === "info") {
  const me = await call("getMe");
  const hook = await call("getWebhookInfo");
  const who = me.result as { username?: string } | undefined;
  const info = hook.result as { url?: string; pending_update_count?: number; last_error_message?: string } | undefined;
  console.log(`bot: ${who?.username ? "@" + who.username : (me.description ?? "unknown")}`);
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
