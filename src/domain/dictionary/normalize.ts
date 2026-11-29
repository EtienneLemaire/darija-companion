/**
 * English normalisation for the dictionary (DICTIONARY_PLAN.md §4.1). The same function keys the
 * glosses at build time and the query at search time, so `To Eat`, `eat` and `eat!` meet.
 * Import-free and erasable TypeScript: the build script (Node) runs it as is.
 */

const LEADING_WORD = /^(to|the|a|an) (?=\S)/;

export function normalizeEnglish(text: string): string {
  let s = text
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    // Punctuation becomes a space; the apostrophe stays inside a word (don't).
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/(^|\s)'+|'+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  // "to eat", "the dog", "a cat": the leading particle is dropped (once).
  s = s.replace(LEADING_WORD, '');
  return s;
}

/** The words of a normalised key. */
export const keyWords = (key: string): string[] => (key ? key.split(' ') : []);
