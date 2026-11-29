/**
 * Lookup key for Latin Darija (ARABIC_TRANSLITERATION_PLAN.md §1).
 *
 * Pure and import-free: the lexicon build script (Node) and the app share this one function,
 * so a word is keyed the same way when the lexicon is built and when it is looked up.
 * The key only serves matching; displayed and stored text is never altered.
 */

/**
 * `l-Flous` → `lflos`, `bzzaf` → `bzaf`, `9ahwa` / `qahwa` → `9ahwa`, `chrb` / `shreb` → `chrb`.
 *
 * Steps, in order: lower-case, drop accents and anything that isn't a letter or digit, then
 * sh/x → ch, kh → 5, q → 9, 8 → h, ou/u → o, drop the schwa `e`, collapse doubled letters.
 */
export function lookupKey(latin: string): string {
  let k = latin
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
  k = k
    .replace(/sh/g, 'ch')
    .replace(/kh/g, '5')
    .replace(/x/g, 'ch')
    .replace(/q/g, '9')
    .replace(/8/g, 'h')
    .replace(/ou/g, 'o')
    .replace(/u/g, 'o')
    .replace(/e/g, '');
  return k.replace(/(.)\1+/g, '$1');
}

/** Tashkeel (harakat, shadda, sukun, dagger alef) and tatweel. */
const ARABIC_MARKS = /[ً-ٰٟـ]/g;
/** Latin and Arabic punctuation, quotes, brackets. */
const PUNCTUATION = /[.,;:!?؟،؛«»"“”'’()[\]{}…\-–—_/\\*]/g;

/**
 * Arabic as stored in the lexicon: tashkeel and tatweel stripped, punctuation removed, spaces
 * collapsed. Hamza and ة are kept (real spelling, unlike in the search normaliser).
 */
export function normalizeArabic(arabic: string): string {
  return arabic.replace(ARABIC_MARKS, '').replace(PUNCTUATION, ' ').replace(/\s+/g, ' ').trim();
}

/** True when the text contains at least one Arabic letter. */
export function hasArabicLetter(s: string): boolean {
  return /[ء-يڤڭگ]/.test(s);
}
