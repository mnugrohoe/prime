import "server-only";
import { readAppSettings, writeAppSettings } from "@/lib/app-settings";
import { allTransactionRows } from "@/features/transactions";
import { listCategories } from "./category.queries";
import { learnKeywords, type LearnedKeywords } from "./category.rules";

// The learned keyword dictionary (owner 2026-12-09): every night the midnight job works out again which
// words of the descriptions go to which category (learnKeywords) and keeps them in `app_settings`; the
// entry form suggests from them when no keyword of the dictionary matches. The `category_keyword` tab
// stays the household's own list: nothing learned is written to it.

/** Works the words out from every row and keeps them. */
export async function relearnKeywords(): Promise<{ rows: number; words: number }> {
  const [rows, categories] = await Promise.all([allTransactionRows(), listCategories()]);
  const words = learnKeywords(
    rows.map((row) => ({ description: row.description ?? null, categoryAppId: row.category_app_id })),
    categories,
  );
  await writeAppSettings({ category_learned: { at: new Date().toISOString(), rows: rows.length, words } }, null);
  return { rows: rows.length, words: Object.keys(words).length };
}

/** The learned words; none before the first night, or when the read fails (suggestions then use the keywords only). */
export async function readLearnedKeywords(): Promise<LearnedKeywords> {
  try {
    return (await readAppSettings(["category_learned"])).category_learned.words;
  } catch {
    return {};
  }
}
