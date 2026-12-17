import "server-only";
import { recordLog } from "@/lib/app-log";

// Why a sign-in from another app was refused, so a failed connection can be read on Settings → Developer. Only reasons and field
// names: never a code, verifier, token or full address. Anyone can cause a refusal, so each instance writes a few a minute at most.

const PER_MINUTE = 10;
let window = { minute: 0, count: 0 };

export function logRefusal(step: "register" | "authorize" | "token", reason: string): void {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== window.minute) window = { minute, count: 0 };
  if (++window.count > PER_MINUTE) return;
  const message = reason.replace(/[^\x20-\x7e]/g, "?").slice(0, 300);
  console.warn(`[mcp.oauth.${step}] ${message}`);
  void recordLog(`mcp.oauth.${step}`, message, "warn");
}
