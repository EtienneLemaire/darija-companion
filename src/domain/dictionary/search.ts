/**
 * Dictionary search (DICTIONARY_PLAN.md §4.2). Pure; the entries come from the lazily loaded
 * dictionary chunk. Levels, best first:
 *   exact gloss → simple plural / verb form → whole word inside a multi-word gloss → prefix.
 * Within a level: entries the notebook already knows, then DODa's word-list order.
 * Erasable TypeScript with `.ts` imports: `npm run lexicon:eval` runs it in Node.
 */
import { keyWords, normalizeEnglish } from './normalize.ts';
import type { DictEntry, DictionaryFile } from './types.ts';

export type MatchLevel = 'exact' | 'form' | 'phrase' | 'prefix';

export interface DictResult {
  entry: DictEntry;
  /** Index into `entries` (stable id within one dictionary file). */
  index: number;
  level: MatchLevel;
  /** For a 'phrase' match: the query word found in the gloss ("go" in "go out"). */
  word?: string;
}

export const MAX_RESULTS = 20;
const PREFIX_MIN = 3;
const LEVEL_RANK: Record<MatchLevel, number> = { exact: 0, form: 1, phrase: 2, prefix: 3 };

interface WordIndex {
  /** word → multi-word keys containing it */
  phrases: Map<string, string[]>;
  keys: string[];
}

const wordIndexes = new WeakMap<DictionaryFile, WordIndex>();

function wordIndex(dict: DictionaryFile): WordIndex {
  let idx = wordIndexes.get(dict);
  if (!idx) {
    const phrases = new Map<string, string[]>();
    const keys = Object.keys(dict.index);
    for (const key of keys) {
      const ws = keyWords(key);
      if (ws.length < 2) continue;
      for (const w of new Set(ws)) phrases.set(w, [...(phrases.get(w) ?? []), key]);
    }
    idx = { phrases, keys };
    wordIndexes.set(dict, idx);
  }
  return idx;
}

/**
 * Forms of a one-word query that may be the dictionary's key: `dogs` → dog, `berries` → berry,
 * `eating` → eat, `making` → make, `running` → run, `liked` → like. With `plural`, also the
 * plural of the query (`vegetable` → vegetables), since some DODa glosses are plural; only
 * tried when the query has no exact match (`good` shouldn't bring `goods`). Only a suffix
 * strip, no stemmer: a form counts only if it is an existing key.
 */
export function wordForms(q: string, plural = false): string[] {
  if (!q || q.includes(' ')) return [];
  const out: string[] = [];
  const undouble = (s: string) => (/(.)\1$/.test(s) ? s.slice(0, -1) : s);
  if (q.endsWith('ies') && q.length > 4) out.push(`${q.slice(0, -3)}y`);
  if (q.endsWith('es') && q.length > 3) out.push(q.slice(0, -2));
  if (q.endsWith('s') && !q.endsWith('ss') && q.length > 2) out.push(q.slice(0, -1));
  if (q.endsWith('ing') && q.length > 5) {
    const stem = q.slice(0, -3);
    out.push(stem, `${stem}e`, undouble(stem));
  }
  if (q.endsWith('ed') && q.length > 4) {
    const stem = q.slice(0, -2);
    out.push(stem, `${stem}e`, q.slice(0, -1), undouble(stem));
    if (stem.endsWith('i')) out.push(`${stem.slice(0, -1)}y`);
  }
  if (plural) out.push(`${q}s`, `${q}es`);
  return [...new Set(out)].filter((f) => f !== q);
}

export interface SearchOptions {
  limit?: number;
  /** Entries already in the notebook come first within their level. */
  isKnown?: (index: number) => boolean;
}

export function searchDictionary(
  dict: DictionaryFile,
  query: string,
  { limit = MAX_RESULTS, isKnown }: SearchOptions = {},
): DictResult[] {
  const q = normalizeEnglish(query);
  if (!q) return [];
  const results: DictResult[] = [];
  const seen = new Set<number>();
  const add = (key: string, level: MatchLevel, word?: string) => {
    for (const index of dict.index[key] ?? []) {
      if (seen.has(index)) continue;
      seen.add(index);
      results.push({ entry: dict.entries[index], index, level, word });
    }
  };

  add(q, 'exact');
  const forms = wordForms(q, !dict.index[q]).filter((f) => dict.index[f]);
  for (const f of forms) add(f, 'form');

  const { phrases, keys } = wordIndex(dict);
  if (!q.includes(' ')) {
    for (const w of [q, ...forms]) for (const key of phrases.get(w) ?? []) add(key, 'phrase', w);
  }

  if (!results.length && q.length >= PREFIX_MIN) {
    for (const key of keys) if (key.startsWith(q)) add(key, 'prefix');
  }

  results.sort(
    (a, b) =>
      LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
      Number(!!isKnown?.(b.index)) - Number(!!isKnown?.(a.index)) ||
      a.index - b.index,
  );
  return results.slice(0, limit);
}
