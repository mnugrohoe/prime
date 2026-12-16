"use client";



/** Questions the bot reads today; the same in every language, as the dictionary reads Indonesian and English. */
export const EXAMPLES = ["kopi 25rb cash", "saldo", "sisa budget", "tagihan", "todo: beli galon"];

export interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
