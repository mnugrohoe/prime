// A small classifier for the category of an entry (owner 2026-12-18): naive Bayes over the words of the household's own
// saved descriptions, with character trigrams so a typo ("kpoi") still lands near "kopi". It is trained from the saved
// transactions every time (a few thousand short lines take a few milliseconds), so a correction teaches it at once and
// nothing is stored. It only GUESSES: the guess goes first among the options, the member taps, and a model is not asked
// for what the household already shows. Pure.

import { stripTradeWords } from "./assistant.words";

export interface TrainRow {
  description: string | null;
  categoryAppId: string;
}

export interface Guess {
  categoryAppId: string;
  /** 0 to 1, among the categories the household has used. */
  probability: number;
  /** The next best, for the options. */
  others: string[];
}

/** The fewest saved lines before the classifier speaks at all. */
const MIN_ROWS = 20;
/** The fewest lines a category needs to be guessed. */
const MIN_PER_CATEGORY = 2;

const words = (text: string) => stripTradeWords(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^\d+$/.test(w));

/** The words of a line, and the three-letter pieces of each word, as features. */
export function features(text: string): string[] {
  const out: string[] = [];
  for (const word of words(text)) {
    out.push(`w:${word}`);
    const padded = `^${word}$`;
    for (let i = 0; i + 3 <= padded.length; i++) out.push(`c:${padded.slice(i, i + 3)}`);
  }
  return out;
}

export interface Model {
  rows: number;
  categories: Map<string, { rows: number; total: number; counts: Map<string, number> }>;
  vocabulary: Set<string>;
}

export function train(rows: TrainRow[]): Model {
  const model: Model = { rows: 0, categories: new Map(), vocabulary: new Set() };
  for (const row of rows) {
    const list = features(row.description ?? "");
    if (list.length === 0) continue;
    model.rows += 1;
    const entry = model.categories.get(row.categoryAppId) ?? { rows: 0, total: 0, counts: new Map() };
    entry.rows += 1;
    for (const f of list) {
      entry.counts.set(f, (entry.counts.get(f) ?? 0) + 1);
      entry.total += 1;
      model.vocabulary.add(f);
    }
    model.categories.set(row.categoryAppId, entry);
  }
  return model;
}

/** The likeliest category for a description, or null when there is too little to go on or no word is known. */
export function classify(model: Model, description: string): Guess | null {
  if (model.rows < MIN_ROWS) return null;
  const list = features(description);
  const known = list.filter((f) => model.vocabulary.has(f));
  // not one word or piece of a word seen before: a guess would only be the most common category
  if (known.length === 0) return null;
  const size = model.vocabulary.size;
  const scored: { id: string; score: number }[] = [];
  for (const [id, entry] of model.categories) {
    if (entry.rows < MIN_PER_CATEGORY) continue;
    let score = Math.log(entry.rows / model.rows);
    for (const f of known) score += Math.log(((entry.counts.get(f) ?? 0) + 1) / (entry.total + size));
    scored.push({ id, score });
  }
  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0]!.score;
  const sum = scored.reduce((total, s) => total + Math.exp(s.score - top), 0);
  return { categoryAppId: scored[0]!.id, probability: 1 / sum, others: scored.slice(1, 4).map((s) => s.id) };
}
