import type { Route } from "./assistant.reader";

// How sure the dictionary is of what a message means, as a percentage (owner 2026-12-18): shown under the bot's reply, and
// below CONFIDENCE_MIN the model is asked to read the message too, so that what the dictionary missed shows up in the review
// (chat.review) and can be taught. The score is a sum of what was read for certain, not a probability.

/** Under this the dictionary asks the model when there is one. */
export const CONFIDENCE_MIN = 80;

/** What a past entry with the same words gave: counts as a category found, though not as surely as a keyword. */
export interface Remembered {
  category: boolean;
  /** The classifier's guess for the category (0 to 1), when the dictionary and the past had none. */
  guess?: number;
}

/** One line of the sum: what was read (`k`), the points it gave and the most it could give. Shown in the reply's small dropdown. */
export interface Step {
  k: "noRoute" | "talk" | "keyword" | "keywordMore" | "amount" | "category" | "account" | "date" | "words" | "shape";
  points: number;
  max: number;
}

export function confidenceSteps(route: Route | null, more = false, remembered: Remembered = { category: false }): Step[] {
  if (!route) return [{ k: "noRoute", points: 0, max: 100 }];
  if (route.kind === "smalltalk") return [{ k: "talk", points: 95, max: 95 }];
  // a keyword matched, but the message asks why or compares: the tools can show a figure, not a reason
  if (route.kind === "tool") return more ? [{ k: "keywordMore", points: 55, max: 90 }] : [{ k: "keyword", points: 90, max: 90 }];
  const r = route.reading;
  return [
    // an amount under a thousand with no unit ("kopi 50") may be thousands
    { k: "amount", points: r.amount.kind === "one" ? (r.small !== undefined ? 25 : 35) : 0, max: 35 },
    { k: "category", points: r.category.kind === "one" ? 30 : r.category.kind === "many" ? 10 : remembered.category ? 24 : remembered.guess !== undefined ? 12 + Math.round(12 * remembered.guess) : r.guess?.category ? 12 : 0, max: 30 },
    { k: "account", points: r.account.kind === "one" ? 20 : r.account.kind === "many" ? 8 : r.guess?.account ? 10 : 12, max: 20 },
    { k: "date", points: 5, max: 5 },
    { k: "words", points: r.description.trim() ? 10 : 0, max: 10 },
  ];
}

/** The score of a list of steps, between 0 and 100. */
export const sumOf = (steps: Step[]) => Math.max(0, Math.min(100, steps.reduce((sum, step) => sum + step.points, 0)));

export function confidenceOf(route: Route | null, more = false, remembered: Remembered = { category: false }): number {
  return sumOf(confidenceSteps(route, more, remembered));
}
