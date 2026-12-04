/**
 * Tokenising and Darija morphology before lookup (ARABIC_TRANSLITERATION_PLAN.md §4.1, §4.2):
 * the article (`l-`, assimilated `s-`, `n-`…), joined prepositions (`b l-7lib` → بالحليب) and the
 * `ma…ch` negation.
 */
import { lookupKey } from './key.ts';

export interface Token {
  /** As typed (case kept). */
  text: string;
  kind: 'word' | 'punct';
}

/** Punctuation split off words. Apostrophes and inner hyphens stay inside the word. */
const PUNCT = new Set([...'.,;:!?…"«»()[]؟،؛“”']);
/** Latin → Arabic punctuation; others are kept as they are. */
const PUNCT_AR: Record<string, string> = { '?': '؟', ',': '،', ';': '؛' };
/** Punctuation written against the word before it (no space before). */
export const CLOSING_PUNCT = new Set([...'.,;:!?…»)]؟،؛”"']);
/** Punctuation written against the word after it. */
export const OPENING_PUNCT = new Set([...'«([“']);

export function convertPunct(p: string): string {
  return PUNCT_AR[p] ?? p;
}

/** Split on whitespace; punctuation becomes separate tokens. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const chunk of text.split(/\s+/)) {
    if (!chunk) continue;
    let start = 0;
    let end = chunk.length;
    const lead: Token[] = [];
    const trail: Token[] = [];
    while (start < end && (PUNCT.has(chunk[start]) || chunk[start] === '-')) {
      if (chunk[start] !== '-') lead.push({ text: chunk[start], kind: 'punct' });
      start++;
    }
    while (end > start && (PUNCT.has(chunk[end - 1]) || chunk[end - 1] === '-')) {
      if (chunk[end - 1] !== '-') trail.unshift({ text: chunk[end - 1], kind: 'punct' });
      end--;
    }
    out.push(...lead);
    if (end > start) out.push({ text: chunk.slice(start, end), kind: 'word' });
    out.push(...trail);
  }
  return out;
}

/** Sun letters the article assimilates to, as written in Latin (`d-dar`, `sh-shta`). */
const SUN_LETTERS = ['t', 'd', 'r', 'z', 's', 'n', 'j', 'ch', 'sh'];

/**
 * Article forms before a hyphen: `l-`, `el-`, `al-`, and the assimilated (sun-letter) forms, bare or
 * with the helping vowel the course writes `a` (`d-dar`, `dd-ar`, `ad-dar`, `ed-dar`).
 */
const ARTICLE_PREFIXES = new Set([
  'l',
  'el',
  'al',
  'll',
  ...SUN_LETTERS.flatMap((c) => [c, c + c, 'a' + c, 'e' + c]),
]);

/** `l-flous` → `{ prefix: 'l', rest: 'flous' }`; `s-sarf` → `{ prefix: 's', rest: 'sarf' }`. */
export function splitArticle(word: string): { prefix: string; rest: string } | null {
  const m = /^([A-Za-z]{1,4})-(.+)$/.exec(word);
  if (!m || !ARTICLE_PREFIXES.has(m[1].toLowerCase()) || !lookupKey(m[2])) return null;
  return { prefix: m[1], rest: m[2] };
}

/** ال + word, unless the Arabic already carries the article. */
export function addArticle(arabic: string): string {
  return arabic.startsWith('ال') ? arabic : `ال${arabic}`;
}

/** `b` / `f` written apart before an article word form one Arabic word (`b l-7lib` → بالحليب). */
const JOINED_PREPOSITIONS: Record<string, string> = { b: 'ب', f: 'ف' };

export function joinedPreposition(word: string, next: Token | undefined): string | null {
  const ar = JOINED_PREPOSITIONS[word.toLowerCase()];
  return ar && next?.kind === 'word' && splitArticle(next.text) ? ar : null;
}

/** `3ndich` → `ma3ndich` (DODa writes the negation joined). `null` when not a negated form. */
export function negationKey(key: string): string | null {
  return key.length > 2 && key.endsWith('ch') && !key.startsWith('ma') ? `ma${key}` : null;
}

/** ماعنديش → عنديش. */
export function stripNegation(arabic: string): string {
  return arabic.startsWith('ما') && arabic.length > 3 ? arabic.slice(2) : arabic;
}

const PERSON_AR: Record<string, string> = { n: 'ن', t: 'ت', y: 'ي' };

/**
 * Imperfective prefix `ka-` / `ta-` before n/t/y (`kanbghi`, `kaybghi`): DODa often writes it
 * كا…, the usual spelling is ك + the conjugated stem (كنبغي). Works on the lookup key.
 */
export function splitImperfective(key: string): { prefix: string; person: string; stemKey: string } | null {
  const m = /^([kt])a([nty])(.{2,})$/.exec(key);
  if (!m) return null;
  return { prefix: m[1] === 'k' ? 'ك' : 'ت', person: PERSON_AR[m[2]], stemKey: m[2] + m[3] };
}

/** كانبغي / تايبغي: the long spelling of the imperfective prefix. */
export function isLongImperfective(arabic: string): boolean {
  return /^[كت]ا[نتي]/.test(arabic);
}

/** `sarf` → `srf`: the key without its inner `a` vowels (DODa often leaves short vowels out). */
export function skeletonKey(key: string): string | null {
  if (key.length < 4) return null;
  const inner = key.slice(1, -1).replace(/a/g, '');
  const skel = key[0] + inner + key[key.length - 1];
  return skel !== key && skel.length >= 3 ? skel.replace(/(.)\1+/g, '$1') : null;
}

/** `ma` followed by a `…ch` word: the separate negation particle ما. */
export function isSeparateNegation(word: string, next: Token | undefined): boolean {
  return lookupKey(word) === 'ma' && next?.kind === 'word' && lookupKey(next.text).endsWith('ch');
}

/** A group of Latin word tokens that becomes one Arabic word. */
export interface WordGroup {
  latin: string;
  /** Joined preposition (ب / ف) followed by an article word, if any. */
  preposition?: string;
  /** The word looked up (the article word, for a joined preposition). */
  word: string;
}

/** Word tokens grouped as they map onto Arabic words (`b l-7lib` is one group). */
export function groupWords(tokens: Token[]): WordGroup[] {
  const words = tokens.filter((t) => t.kind === 'word');
  const groups: WordGroup[] = [];
  for (let i = 0; i < words.length; i++) {
    const prep = joinedPreposition(words[i].text, words[i + 1]);
    if (prep) {
      groups.push({
        latin: `${words[i].text} ${words[i + 1].text}`,
        preposition: prep,
        word: words[i + 1].text,
      });
      i++;
    } else {
      groups.push({ latin: words[i].text, word: words[i].text });
    }
  }
  return groups;
}
