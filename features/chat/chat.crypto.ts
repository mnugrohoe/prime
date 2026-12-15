import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Chat messages are sealed before they reach the database (AES-256-GCM, one random IV per message). The
// key is a server environment value, so a dump of the database, a backup or an SQL reader sees only
// text it cannot read. This is encryption at rest, not end to end: the server reads a message to answer
// it, and a bot cannot work otherwise. The seal is bound to the conversation and the message
// (`context`), so a sealed text moved to another message or conversation fails to open.

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function sealText(key: Buffer, context: string, plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")}`;
}

/** The text, or null when the seal is not ours, was changed, or belongs to another message. */
export function openText(key: Buffer, context: string, sealed: string): string | null {
  const [version, data] = sealed.split(".");
  if (version !== VERSION || !data) return null;
  try {
    const raw = Buffer.from(data, "base64");
    if (raw.length < IV_BYTES + TAG_BYTES) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, IV_BYTES));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** What a seal is bound to. */
export const sealContext = (conversationId: string, messageId: string) => `${conversationId}:${messageId}`;
