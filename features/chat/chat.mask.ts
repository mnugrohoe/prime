// Another member's chat for a Developer (owner 2026-12-16): every number becomes 9s, keeping its length, sign
// and unit ("25rb" reads "99rb"), so a model can still review what was typed without the amounts. A value that
// is a whole date or time stays, or a review could not tell which period was meant. Pure.

import { spellNumbers } from "@/features/assistant/assistant.words";

const DATE = /^\d{4}-\d{2}(-\d{2}(T[\d:.]+Z)?)?$/;
// an amount written in words ("dua puluh ribu") is turned into digits first, as the assistant reads it, so it is masked too
// (Cloudflare audit F-2c217687a4)
const nines = (text: string) => spellNumbers(text).replace(/\d/g, "9");

export function maskNumbers<T>(value: T): T {
  if (typeof value === "string") return (DATE.test(value) ? value : nines(value)) as T;
  if (typeof value === "number") return Number(nines(String(value))) as T;
  if (Array.isArray(value)) return value.map(maskNumbers) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, maskNumbers(v)])) as T;
  return value;
}

/**
 * Owner 2026-12-18, "for now": another member's room is shown with its numbers, so a Developer can see where and when an
 * error happened. Set to true to mask them again (Q123).
 */
export const MASK_ROOM_NUMBERS = false;
export const roomNumbers = <T,>(value: T): T => (MASK_ROOM_NUMBERS ? maskNumbers(value) : value);
