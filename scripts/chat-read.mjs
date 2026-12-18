// Reads the chat for a review, read-only, from a given time on (docs/07-AI-FALLBACK.md, "Review log").
//   node scripts/chat-read.mjs <envfile> [--since=<ISO time>] [--members]
// Counts cover every member; message text is Developer logins only, unless --members. Digits are masked unless --numbers
// (owner 2026-12-18, for now: to see where and when an error happened).
// The same rule as the app (Q123): another member's text only ever with numbers masked.
// Production only when the owner asks (docs/06-AGENTS.md §4).
import crypto from "node:crypto";
import fs from "node:fs";
import pg from "pg";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const since = args.find((a) => a.startsWith("--since="))?.slice(8) ?? "1970-01-01T00:00:00Z";
if (!file || Number.isNaN(Date.parse(since))) {
  console.error("Usage: node scripts/chat-read.mjs <envfile> [--since=<ISO time>] [--members]");
  process.exit(1);
}

const env = {};
for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
}
const key = Buffer.from(env.CHAT_ENCRYPTION_KEY || "", "base64");

function open(context, sealed) {
  const [version, data] = sealed.split(".");
  if (version !== "v1" || !data) return null;
  try {
    const raw = Buffer.from(data, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
  } catch {
    return null;
  }
}
// stored text is printed with its control characters replaced, so a message cannot drive the terminal (Cloudflare audit F-8e134bda89)
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}]/gu, "?");
const mask = (text) => plain(args.includes("--numbers") ? String(text).replace(/\s+/g, " ") : String(text).replace(/\d/g, "9").replace(/\s+/g, " ")).slice(0, 160);

const db = new pg.Client({ connectionString: env.SUPABASE_DB_URL || env.DATABASE_URL, connectionTimeoutMillis: 15_000 });
await db.connect();
try {
  await db.query("begin read only");
  const counts = async (title, sql) => {
    const { rows } = await db.query(sql, [since]);
    console.log(`## ${title}`);
    for (const row of rows) console.log(Object.values(row).map((v) => (v === null || (typeof v === "string" && v.length === 0) ? "-" : v instanceof Date ? v.toISOString() : plain(v))).join(" | "));
  };
  await counts("events", "select kind, detail, count(*) from chat_events where created_at > $1 group by 1, 2 order by 1, 3 desc");
  await counts("model calls", "select reason, outcome, model, gap, verdict, count(*) from assistant_fallbacks where created_at > $1 group by 1, 2, 3, 4, 5 order by 6 desc");
  await counts("model errors", "select message, count(*), min(created_at) as first, max(created_at) as last from app_logs where context = 'chat.model' and created_at > $1 group by 1 order by 2 desc limit 10");

  const roles = args.includes("--members") ? ["DEVELOPER", "ADMIN", "MEMBER"] : ["DEVELOPER"];
  const { rows } = await db.query(
    "select m.id, m.conversation_id, m.payload, m.created_at from chat_messages m join chat_conversations c on c.id = m.conversation_id join users u on u.id = c.user_id where m.created_at > $1 and u.role = any($2) order by m.created_at",
    [since, roles],
  );
  console.log(`## messages (${rows.length})`);
  for (const row of rows) {
    const payload = open(`${row.conversation_id}:${row.id}`, row.payload);
    if (!payload) continue;
    if (payload.author === "member") console.log(`${row.created_at.toISOString()} U: ${mask(payload.text)}`);
    else console.log(plain(`${row.created_at.toISOString()}   B: ${payload.reply.kind} ${payload.reply.field ?? payload.reply.tool ?? payload.reply.code ?? ""}`));
  }
  const last = await db.query("select max(created_at) as at from chat_messages");
  console.log(`## read up to ${last.rows[0].at?.toISOString() ?? "-"} (use as --since next time)`);
  await db.query("rollback");
} finally {
  await db.end();
}
