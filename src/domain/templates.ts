import { normalizeChars } from './search-normalize';

/**
 * Sentence-builder templates (spec §6). Stored as data: the app never generates Darija from them;
 * they only frame an intention and find the learner's saved, teacher-verified examples.
 */
export interface SentenceTemplate {
  id: string;
  /** French intention with a blank: "Je veux ___". */
  french: string;
  /** What fills the blank. */
  slot: string;
  /** Matches the (normalised: lower-case, no accents) French of saved sentences built on this pattern. */
  pattern: RegExp;
}

export const SENTENCE_TEMPLATES: SentenceTemplate[] = [
  {
    id: 'want',
    french: 'Je veux ___',
    slot: 'une chose',
    pattern: /^(je veux|je voudrais|j'?\s?aimerais)\b/,
  },
  { id: 'going', french: 'Je vais ___', slot: 'un lieu ou une action', pattern: /^je vais\b/ },
  {
    id: 'where',
    french: 'Où est ___ ?',
    slot: 'un lieu ou une chose',
    pattern: /^(ou est|ou sont|ou se trouve)\b/,
  },
  { id: 'have', french: "J'ai ___", slot: 'une chose', pattern: /^(j'?\s?ai|je n'?\s?ai pas)\b/ },
  {
    id: 'give',
    french: 'Tu peux me donner ___ ?',
    slot: 'une chose',
    pattern: /^(tu peux me donner|peux-?tu me donner|donne-?moi|apporte-?moi)\b/,
  },
];

/** True if a saved sentence's French follows the template ("Je voudrais un thé" → want). */
export function matchesTemplate(t: SentenceTemplate, french: string): boolean {
  const n = normalizeChars(french)
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return t.pattern.test(n);
}

/** "Je veux ___" + "le thé" → "Je veux le thé". */
export function fillTemplate(t: SentenceTemplate, filler: string): string {
  return t.french.replace('___', filler.trim() || '___');
}
