/**
 * The user's notebook as a suggestion source (ARABIC_TRANSLITERATION_PLAN.md §4.3): every
 * (Latin, Arabic) pair they already have, indexed with the same key as the lexicon. Sentences
 * are split into words when Latin and Arabic have the same word count.
 */
import { lookupKey, normalizeArabic } from './key.ts';
import { groupWords, tokenize } from './morphology.ts';
import type { NotebookIndex } from './types.ts';

export interface NotebookPair {
  latin: string;
  arabic: string;
}

export function buildNotebookIndex(pairs: NotebookPair[]): NotebookIndex {
  const counts = new Map<string, Map<string, number>>();
  const texts = new Map<string, string>();
  const add = (key: string, arabic: string, weight = 1) => {
    if (!key || !arabic) return;
    const m = counts.get(key) ?? new Map<string, number>();
    m.set(arabic, (m.get(arabic) ?? 0) + weight);
    counts.set(key, m);
  };

  for (const { latin, arabic } of pairs) {
    if (!latin?.trim() || !arabic?.trim()) continue;
    const groups = groupWords(tokenize(latin));
    const arWords = normalizeArabic(arabic).split(' ').filter(Boolean);
    if (!groups.length || !arWords.length) continue;
    if (groups.length > 1) texts.set(lookupKey(latin), arabic.trim());
    if (groups.length === 1 && arWords.length > 1) {
      // One Latin word written as several Arabic words: keep the whole.
      add(lookupKey(groups[0].latin), arWords.join(' '), 2);
      continue;
    }
    if (groups.length !== arWords.length) continue;
    groups.forEach((g, i) => {
      const ar = arWords[i];
      // A whole item (one word) counts more than a word taken out of a sentence.
      const w = groups.length === 1 ? 2 : 1;
      add(lookupKey(g.latin), ar, w);
      if (g.preposition && ar.startsWith(g.preposition)) add(lookupKey(g.word), ar.slice(1), w);
    });
  }

  const words = new Map<string, string[]>();
  for (const [key, m] of counts) {
    words.set(
      key,
      [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([ar]) => ar),
    );
  }
  return { words, texts };
}
