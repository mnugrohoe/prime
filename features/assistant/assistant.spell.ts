// A small keyboard-aware spell guess over the household's own words, the way a phone keyboard weighs it:
// how often a word is used times how easily it is mistyped as what was entered. No general dictionary, so a
// shop or a bank it knows is never "corrected" into a textbook word. A guess is only ever offered. Pure.

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const PLACE = new Map(ROWS.flatMap((row, y) => [...row].map((key, x) => [key, [x + y * 0.5, y] as const])));
const beside = (a: string, b: string) => {
  const [p, q] = [PLACE.get(a), PLACE.get(b)];
  return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
};
const bones = (word: string) => word[0]! + word.slice(1).replace(/[aiueo]/g, "");

/** How likely `typed` is a slip for `word`: 0 when it is not one mistake away. */
export function likeness(typed: string, word: string): number {
  if (typed === word) return 0;
  if (Math.abs(typed.length - word.length) <= 1) {
    let i = 0;
    while (i < typed.length && typed[i] === word[i]) i++;
    const rest = (a: number, b: number) => typed.slice(i + a) === word.slice(i + b);
    if (typed.length === word.length) {
      if (typed[i] === word[i + 1] && typed[i + 1] === word[i] && rest(2, 2)) return 1;
      if (rest(1, 1)) return beside(typed[i]!, word[i]!) ? 1 : 0.3;
    } else if (rest(1, 0) || rest(0, 1)) return 0.8;
  }
  // typed without its vowels: "mkn" for "makan", "csh" for "cash"
  return typed.length >= 3 && typed.length < word.length && bones(typed) === typed && bones(word) === typed ? 0.6 : 0;
}

/** The household's word the typed one most likely is, or null when none or two are as likely. */
export function guessWord(typed: string, vocabulary: Map<string, number>): string | null {
  const word = typed.toLowerCase();
  if (word.length < 3 || vocabulary.has(word)) return null;
  let best: string | null = null;
  let top = 0;
  let tied = false;
  for (const [candidate, count] of vocabulary) {
    const score = likeness(word, candidate) * Math.log2(2 + count);
    if (score > top) [best, top, tied] = [candidate, score, false];
    else if (score > 0 && score === top) tied = true;
  }
  return tied ? null : best;
}
