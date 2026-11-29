import { duplicateKey } from './search-normalize';

/** A sentence with one word blanked: `before` ___ `after`, `answer` fills the gap. */
export interface Cloze {
  before: string;
  answer: string;
  after: string;
}

const EDGE_PUNCT = /^([«"'“(¿¡]*)(.*?)([»"'”)?!.,;:…]*)$/u;

/**
 * Pick the word to hide in a sentence (sentence-completion cards, plan Phase 8):
 * a word or verb linked to the sentence if one appears in it, else the longest word.
 * Deterministic, so the same card always asks the same thing. Undefined for one-word sentences.
 */
export function clozeFor(
  item: { type: string; darijaLatin: string },
  usedWords: string[],
): Cloze | undefined {
  if (item.type !== 'sentence') return undefined;
  const tokens = item.darijaLatin.split(/(\s+)/); // keeps the separators at odd indexes
  const words = tokens
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.trim().length > 0)
    .map(({ t, i }) => {
      const [, lead = '', core = '', trail = ''] = EDGE_PUNCT.exec(t) ?? [];
      return { i, lead, core, trail, key: duplicateKey(core, 'dj') };
    })
    .filter((w) => w.key.length > 0);
  if (words.length < 2) return undefined;

  const usedKeys = new Set(usedWords.map((w) => duplicateKey(w, 'dj')).filter(Boolean));
  const target =
    words.find((w) => usedKeys.has(w.key)) ??
    [...words].sort((a, b) => b.key.length - a.key.length || a.i - b.i)[0];

  return {
    before: tokens.slice(0, target.i).join('') + target.lead,
    answer: target.core,
    after: target.trail + tokens.slice(target.i + 1).join(''),
  };
}
