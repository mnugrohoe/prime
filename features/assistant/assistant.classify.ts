// A small classifier for the category of an entry: a logistic regression over the words of the household's own saved
// descriptions, their three- and four-letter pieces (a typo, "kpoi", still lands near "kopi") and the size of the amount.
// It is trained from the saved transactions every time (about a tenth of a second for 2,000 lines), so a correction
// teaches it at once and nothing is stored. It only GUESSES: the guess goes first among the options and the member taps.
// It replaced a naive Bayes on 2026-12-19: on entries held back in time order that one claimed 84% and was right 64%,
// this one claims 72% and is right 70% (docs/07-AI-FALLBACK.md, "The classifier"). Pure.

import { stripTradeWords } from "./assistant.words";

export interface TrainRow {
  description: string | null;
  categoryAppId: string;
  amount?: number | null;
}

export interface Guess {
  categoryAppId: string;
  /** 0 to 1, among the categories the household has used. Close to how often such a guess is right. */
  probability: number;
  /** The next best, for the options. */
  others: string[];
}

/** The fewest saved lines before the classifier speaks at all. */
const MIN_ROWS = 20;
/** The fewest lines a category needs to be guessed. */
const MIN_PER_CATEGORY = 2;
const PASSES = 12;
const RATE = 0.3;
const DECAY = 2e-5;
/** Softens the scores so the probability matches how often the guess is right; measured 1.4 to 1.5 on both databases. */
const TEMPERATURE = 1.4;

const words = (text: string) => stripTradeWords(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^\d+$/.test(w));

/** What a line is made of, with a weight each: its words, pairs of words, pieces of words, and the size of the amount. */
export function features(text: string, amount?: number | null): Map<string, number> {
  const found = new Set<string>();
  words(text).forEach((word, i, all) => {
    found.add(`w:${word}`);
    if (i > 0) found.add(`b:${all[i - 1]}_${word}`);
    const padded = `^${word}$`;
    for (const size of [3, 4]) for (let at = 0; at + size <= padded.length; at++) found.add(`c:${padded.slice(at, at + size)}`);
  });
  // a long line weighs as much as a short one
  const scale = 2 / Math.sqrt(found.size || 1);
  const out = new Map([...found].map((f) => [f, (f.startsWith("w:") ? 1.6 : 1) * scale]));
  if (found.size > 0 && amount && amount > 0) {
    // doubling steps, shared with the neighbours: 24.000 and 26.000 are the same size
    const size = Math.round(Math.log2(amount));
    out.set(`$${size}`, 0.5);
    out.set(`$${size - 1}`, 0.25);
    out.set(`$${size + 1}`, 0.25);
  }
  return out;
}

export interface Model {
  rows: number;
  categories: string[];
  vocabulary: Map<string, number>;
  /** One weight per feature and category, feature by feature. */
  weights: Float64Array;
  bias: Float64Array;
}

const silent: Model = { rows: 0, categories: [], vocabulary: new Map(), weights: new Float64Array(), bias: new Float64Array() };

export function train(rows: TrainRow[]): Model {
  const perCategory = new Map<string, number>();
  const usable = rows.flatMap((row) => {
    const list = features(row.description ?? "", row.amount);
    if (list.size === 0) return [];
    perCategory.set(row.categoryAppId, (perCategory.get(row.categoryAppId) ?? 0) + 1);
    return [{ list, categoryAppId: row.categoryAppId }];
  });
  if (usable.length < MIN_ROWS) return { ...silent, rows: usable.length };
  const categories = [...perCategory].filter(([, n]) => n >= MIN_PER_CATEGORY).map(([id]) => id);
  const index = new Map(categories.map((id, i) => [id, i]));
  const vocabulary = new Map<string, number>();
  const samples = usable.flatMap(({ list, categoryAppId }) => {
    const label = index.get(categoryAppId);
    if (label === undefined) return [];
    return [{ label, list: [...list].map(([f, weight]) => [vocabulary.get(f) ?? (vocabulary.set(f, vocabulary.size), vocabulary.size - 1), weight] as const) }];
  });
  const size = categories.length;
  const weights = new Float64Array(vocabulary.size * size);
  const bias = new Float64Array(size);
  // AdaGrad: each weight slows down as it learns, so a rare word and a common one both settle in a few passes
  const weightSum = new Float64Array(weights.length).fill(1e-6);
  const biasSum = new Float64Array(size).fill(1e-6);
  // a fixed shuffle: the same entries always give the same guess
  let seed = 7;
  const next = (below: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed % below;
  };
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = samples.length - 1; i > 0; i--) {
      const j = next(i + 1);
      [samples[i], samples[j]] = [samples[j]!, samples[i]!];
    }
    for (const { label, list } of samples) {
      const chance = softmax(scores(list, weights, bias));
      for (let k = 0; k < size; k++) {
        const miss = chance[k]! - (k === label ? 1 : 0);
        biasSum[k]! += miss * miss;
        bias[k]! -= (RATE * miss) / Math.sqrt(biasSum[k]!);
        if (Math.abs(miss) < 1e-4) continue;
        for (const [f, weight] of list) {
          const at = f * size + k;
          const step = miss * weight + DECAY * weights[at]!;
          weightSum[at]! += step * step;
          weights[at]! -= (RATE * step) / Math.sqrt(weightSum[at]!);
        }
      }
    }
  }
  return { rows: usable.length, categories, vocabulary, weights, bias };
}

function scores(list: readonly (readonly [number, number])[], weights: Float64Array, bias: Float64Array): Float64Array {
  const out = Float64Array.from(bias);
  for (const [f, weight] of list) for (let k = 0; k < out.length; k++) out[k]! += weights[f * out.length + k]! * weight;
  return out;
}

function softmax(values: Float64Array, temperature = 1): Float64Array {
  let top = -Infinity;
  for (const v of values) if (v > top) top = v;
  let sum = 0;
  const out = values.map((v) => {
    const e = Math.exp((v - top) / temperature);
    sum += e;
    return e;
  });
  return out.map((v) => v / sum);
}

/** The likeliest category for a description, or null when there is too little to go on or no word is known. */
export function classify(model: Model, description: string, amount?: number | null): Guess | null {
  if (model.rows < MIN_ROWS || model.categories.length === 0) return null;
  const known = [...features(description, amount)].flatMap(([f, weight]) => {
    const at = model.vocabulary.get(f);
    return at === undefined ? [] : [{ f, pair: [at, weight] as const }];
  });
  // not one word or piece of a word seen before: the amount alone would only give the most common category
  if (!known.some(({ f }) => !f.startsWith("$"))) return null;
  const chance = softmax(scores(known.map((k) => k.pair), model.weights, model.bias), TEMPERATURE);
  const ranked = model.categories.map((id, i) => ({ id, p: chance[i]! })).sort((a, b) => b.p - a.p);
  return { categoryAppId: ranked[0]!.id, probability: ranked[0]!.p, others: ranked.slice(1, 5).map((r) => r.id) };
}
