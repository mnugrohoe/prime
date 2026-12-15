import type { PushState } from "./push-client";

// When to ask a member to allow notifications (the first-run prompt): once per device, never while a
// browser has them blocked, and never on top of the install guide. Pure.

export const SNOOZE_DAYS = 7;
export const SNOOZE_KEY = "prime.pushPrompt.until";
export const NEVER_KEY = "prime.pushPrompt.never";

export function snoozeUntil(now: number): number {
  return now + SNOOZE_DAYS * 24 * 60 * 60 * 1000;
}

export function shouldAskPush(input: {
  state: PushState;
  now: number;
  /** Epoch ms until which the member said "not now", or null. */
  snoozedUntil: number | null;
  never: boolean;
  /** A phone that has not seen the install guide yet: it goes first. */
  guidePending: boolean;
}): boolean {
  if (input.state !== "off" || input.never || input.guidePending) return false;
  return input.snoozedUntil === null || input.now >= input.snoozedUntil;
}
