/**
 * Search normalisation. Stored text is never altered: these functions only
 * compute the `searchTokens` index and normalise queries the same way.
 *
 * - lower-case, French accents stripped (marché → marche)
 * - Darija Latin: hyphens / apostrophes ignored (l-flous = lflous = l flous),
 *   digits 3/7/9/2 kept as letters, doubled letters also indexed collapsed (bzzaf ↔ bzaf)
 * - Arabic: tashkeel and tatweel stripped, alef forms → ا, ى → ي, ة → ه
 * - every token is also indexed by its prefixes, so partial typing matches
 */

const COMBINING_MARKS = /[̀-ͯ]/g;
// Arabic tashkeel (fathatan … sukun) and extended marks up to U+065F (includes the
// hamza/madda marks NFD splits off alef carriers), superscript alef, tatweel, Quranic marks.
// eslint-disable-next-line no-misleading-character-class -- a class of standalone combining marks is the point
const ARABIC_MARKS = /[ً-ٰٟـۖ-ۭ]/g;
const LETTER = 'a-z0-9ء-غف-يٱ-ۓ';
const NON_LETTER = new RegExp(`[^${LETTER}]+`, 'g');
/** Characters that glue parts of one Darija/French word: l-flous, l'argent, 3la_wd… */
const INNER_SEPARATOR = /[-'’‘`´_.·]/g;

export const MIN_PREFIX = 1;
const MAX_TOKEN_LENGTH = 40;

/** Script-agnostic character normalisation (no tokenising). */
export function normalizeChars(input: string): string {
  return input
    .normalize('NFD')
    .toLowerCase()
    .replace(COMBINING_MARKS, '')
    .replace(ARABIC_MARKS, '')
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ → ا (in case NFD left any)
    .replace(/ى/g, 'ي') // ى → ي
    .replace(/ة/g, 'ه') // ة → ه
    .replace(/ؤ/g, 'و') // ؤ → و
    .replace(/ئ/g, 'ي') // ئ → ي
    .replace(/œ/g, 'oe') // œ
    .replace(/æ/g, 'ae') // æ
    .normalize('NFC');
}

/** Collapse runs of the same letter: bzzaf → bzaf, kass → kas. */
export function collapseDoubles(token: string): string {
  return token.replace(/(.)\1+/gu, '$1');
}

/** Split normalised text into whitespace words, each split again into its parts. */
function words(normalized: string): string[][] {
  return normalized
    .split(/\s+/)
    .map((w) => w.replace(INNER_SEPARATOR, ' ').replace(NON_LETTER, ' ').split(' ').filter(Boolean))
    .filter((parts) => parts.length > 0);
}

function addWithPrefixes(set: Set<string>, token: string): void {
  const t = token.slice(0, MAX_TOKEN_LENGTH);
  for (let i = MIN_PREFIX; i <= t.length; i++) set.add(t.slice(0, i));
}

function addToken(set: Set<string>, token: string): void {
  if (!token) return;
  addWithPrefixes(set, token);
  const collapsed = collapseDoubles(token);
  if (collapsed !== token) addWithPrefixes(set, collapsed);
}

/** Tokens for one piece of stored text. */
export function tokensForText(text: string | undefined | null, into = new Set<string>()): Set<string> {
  if (!text) return into;
  const ws = words(normalizeChars(text));
  const joinedWords: string[] = [];
  for (const parts of ws) {
    for (const p of parts) addToken(into, p);
    const joined = parts.join('');
    if (parts.length > 1) addToken(into, joined); // l-flous → lflous, l'argent → largent
    joinedWords.push(joined);
  }
  // Adjacent pairs joined, so "lflous" also finds a stored "l flous".
  for (let i = 0; i + 1 < joinedWords.length; i++) addToken(into, joinedWords[i] + joinedWords[i + 1]);
  return into;
}

/** All search tokens for a set of fields (sorted for stable storage). */
export function buildSearchTokens(fields: Array<string | undefined | null>): string[] {
  const set = new Set<string>();
  for (const f of fields) tokensForText(f, set);
  return [...set].sort();
}

/**
 * Query terms: one term per whitespace-separated word, inner separators removed
 * (so "l-flous" and "l'argent" become single terms). Every term must match (AND).
 */
export function queryTerms(query: string): string[] {
  return words(normalizeChars(query))
    .map((parts) => parts.join('').slice(0, MAX_TOKEN_LENGTH))
    .filter(Boolean);
}

/** Alternative forms of one query term that should all count as a match. */
export function termAlternatives(term: string): string[] {
  const c = collapseDoubles(term);
  return c === term ? [term] : [term, c];
}

/** True if a stored token list matches every term of the query. */
export function matchesQuery(tokens: readonly string[] | Set<string>, terms: string[]): boolean {
  const set = tokens instanceof Set ? tokens : new Set(tokens);
  return terms.every((t) => termAlternatives(t).some((a) => set.has(a)));
}

const FR_ARTICLES = /^(le|la|les|l|un|une|des|du|de la|de l|d|se|s)\s+/;

/**
 * Key used for duplicate detection: normalised, separators removed, doubles collapsed,
 * leading French article dropped ("l'argent" ≡ "argent", "l-flous" ≡ "lflous" ≡ "l flous").
 */
export function duplicateKey(text: string, lang: 'fr' | 'dj'): string {
  let n = normalizeChars(text).replace(INNER_SEPARATOR, ' ').replace(NON_LETTER, ' ').trim();
  if (lang === 'fr') n = n.replace(FR_ARTICLES, '');
  return collapseDoubles(n.replace(/\s+/g, ''));
}
