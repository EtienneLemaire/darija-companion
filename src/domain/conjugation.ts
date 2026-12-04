import type { Person, Tense } from './types';

/**
 * Coloured conjugation (CONJUGATION_COLORS_PLAN.md): splits a conjugated form typed by the learner into
 * preverb · prefix · stem · ending, anchored on the `howa` form of the same tense. Pure, display only: the
 * returned slices come from the original text, which is never rewritten. When unsure, `null` (show plain).
 */

export type Script = 'latin' | 'arabic';
export type ConjugationPartKind = 'preverb' | 'prefix' | 'stem' | 'ending';
export interface ConjugationPart {
  text: string;
  kind: ConjugationPartKind;
}

/** A letter (or Latin digraph) with its offsets in the original string; Arabic tashkeel stays on it. */
interface Token {
  key: string;
  vowel: boolean;
  start: number;
  end: number;
}

/** The `howa` stem of one tense, as a pattern: consonants in order, vowels free to move between them. */
export interface Reference {
  script: Script;
  tense: Tense;
  consonants: string[];
  /** The stem starts with a vowel (`akol`): the form's stem must too. */
  leadingVowel: boolean;
  /** Number of vowels the stem ends with (`bgha` → 1, `kteb` → 0). */
  trailingVowels: number;
}

// --- Validation tables (§2). Adjust here after checking with the teacher. ---

interface PersonRule {
  /** Inaccompli only. */
  prefixes?: readonly string[];
  /** '' = no ending. */
  endings: readonly string[];
}
type Table = Record<Tense, Record<Person, PersonRule>>;

const L_PLURAL = ['ou', 'o', 'u', 'w'] as const;
const A_PLURAL = ['و', 'وا'] as const;

export const CONJUGATION_TABLES: Record<Script, Table> = {
  latin: {
    accompli: {
      ana: { endings: ['t'] },
      nta: { endings: ['ti', 't'] }, // Algerian: ktabt (nta) / ktabti (nti)
      nti: { endings: ['ti'] },
      howa: { endings: [''] },
      hiya: { endings: ['at', 'et', 't'] },
      '7na': { endings: ['na'] },
      ntouma: { endings: ['tiw', 'tou', 'tu', 'to'] },
      homa: { endings: L_PLURAL },
    },
    inaccompli: {
      ana: { prefixes: ['n', 'ne'], endings: [''] },
      nta: { prefixes: ['t', 'te'], endings: [''] },
      nti: { prefixes: ['t', 'te'], endings: ['i', 'y'] },
      howa: { prefixes: ['y', 'ye', 'i'], endings: [''] },
      hiya: { prefixes: ['t', 'te'], endings: [''] },
      '7na': { prefixes: ['n', 'ne'], endings: L_PLURAL },
      ntouma: { prefixes: ['t', 'te'], endings: L_PLURAL },
      homa: { prefixes: ['y', 'ye', 'i'], endings: L_PLURAL },
    },
  },
  arabic: {
    accompli: {
      ana: { endings: ['ت'] },
      nta: { endings: ['تي', 'ت'] },
      nti: { endings: ['تي'] },
      howa: { endings: [''] },
      hiya: { endings: ['ات', 'ت'] },
      '7na': { endings: ['نا'] },
      ntouma: { endings: ['تيو', 'تو'] },
      homa: { endings: A_PLURAL },
    },
    inaccompli: {
      ana: { prefixes: ['ن'], endings: [''] },
      nta: { prefixes: ['ت'], endings: [''] },
      nti: { prefixes: ['ت'], endings: ['ي'] },
      howa: { prefixes: ['ي'], endings: [''] },
      hiya: { prefixes: ['ت'], endings: [''] },
      '7na': { prefixes: ['ن'], endings: A_PLURAL },
      ntouma: { prefixes: ['ت'], endings: A_PLURAL },
      homa: { prefixes: ['ي'], endings: A_PLURAL },
    },
  },
};

/** Present marker before the prefix (`ka·n·bghi`); doesn't change with the person. */
const PREVERBS: Record<Script, readonly string[]> = { latin: ['ka', 'ta'], arabic: ['ك', 'ت'] };
/** Inserted before an accompli ending of these persons after a consonant (`7ebb·it`). */
const I_VARIANT: Record<Script, string> = { latin: 'i', arabic: 'ي' };
const I_VARIANT_PERSONS: readonly Person[] = ['ana', 'nta', 'nti', '7na', 'ntouma'];

// --- Tokenising (§3.1) ---

const LATIN_DIGRAPHS: Record<string, string> = { sh: 'S', ch: 'S', kh: 'X', gh: 'G' };
const LATIN_SINGLE: Record<string, string> = { x: 'S', '5': 'X', '9': 'q' };
const LATIN_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

function tokenizeLatin(text: string): Token[] | null {
  const lower = text.toLowerCase();
  if (lower.length !== text.length) return null;
  const out: Token[] = [];
  for (let i = 0; i < lower.length; ) {
    const pair = lower.slice(i, i + 2);
    if (LATIN_DIGRAPHS[pair]) {
      out.push({ key: LATIN_DIGRAPHS[pair], vowel: false, start: i, end: i + 2 });
      i += 2;
      continue;
    }
    const c = lower[i];
    if (!/^[a-z23579]$/.test(c)) return null;
    out.push({ key: LATIN_SINGLE[c] ?? c, vowel: LATIN_VOWELS.has(c), start: i, end: i + 1 });
    i += 1;
  }
  return out;
}

const AR_MARKS = /^[ً-ٰٟـ]$/; // tashkeel + superscript alef + tatweel
const AR_LETTER = /^[ء-غف-يٱ-ۓ]$/;
const AR_FOLD: Record<string, string> = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ک': 'ك', 'ی': 'ي' };
const AR_VOWELS = new Set(['ا', 'و', 'ي', 'ى']);

function tokenizeArabic(text: string): Token[] | null {
  const out: Token[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (AR_MARKS.test(c)) {
      const last = out[out.length - 1];
      if (!last) return null;
      last.end = i + 1;
      continue;
    }
    if (!AR_LETTER.test(c)) return null;
    const key = AR_FOLD[c] ?? c;
    out.push({ key, vowel: AR_VOWELS.has(key), start: i, end: i + 1 });
  }
  return out;
}

const tokenize = (text: string, script: Script) =>
  script === 'latin' ? tokenizeLatin(text) : tokenizeArabic(text);

/** Keys of a table entry, joined; tables are written in canonical spelling, so this can't fail. */
const keyOf = (text: string, script: Script) => (tokenize(text, script) ?? []).map((t) => t.key).join('|');
const keysOf = (tokens: Token[]) => tokens.map((t) => t.key).join('|');

// --- Reference (§3.2) ---

/** Splits `before` into [preverb] prefix of this person; null when it isn't one. */
function splitBefore(
  before: Token[],
  person: Person,
  script: Script,
): { preverb: number; prefix: number } | null {
  const prefixes = CONJUGATION_TABLES[script].inaccompli[person].prefixes ?? [];
  const isPrefix = (toks: Token[]) => toks.length > 0 && prefixes.some((p) => keyOf(p, script) === keysOf(toks));
  if (isPrefix(before)) return { preverb: 0, prefix: before.length };
  for (const pv of PREVERBS[script]) {
    const n = (tokenize(pv, script) ?? []).length;
    if (before.length > n && keyOf(pv, script) === keysOf(before.slice(0, n)) && isPrefix(before.slice(n)))
      return { preverb: n, prefix: before.length - n };
  }
  return null;
}

/** howa stem of one tense, or null when the tense can't be coloured at all. */
export function referenceStem(howaForm: string, tense: Tense, script: Script): Reference | null {
  const tokens = tokenize(howaForm, script);
  if (!tokens?.length) return null;
  let stem = tokens;
  if (tense === 'inaccompli') {
    // Optional preverb + required howa prefix, the longest that leaves a non-empty rest.
    stem = [];
    for (let cut = tokens.length - 1; cut > 0; cut--) {
      if (splitBefore(tokens.slice(0, cut), 'howa', script)) {
        stem = tokens.slice(cut);
        break;
      }
    }
  }
  const consonants = stem.filter((t) => !t.vowel).map((t) => t.key);
  if (!consonants.length) return null;
  let trailingVowels = 0;
  while (trailingVowels < stem.length && stem[stem.length - 1 - trailingVowels].vowel) trailingVowels++;
  return { script, tense, consonants, leadingVowel: stem[0].vowel, trailingVowels };
}

// --- One form (§3.3) ---

/** End index of the stem pattern matched from `s`, or null. */
function matchStem(tokens: Token[], s: number, ref: Reference): number | null {
  let i = s;
  // A leading vowel may drop in other persons: yaktab (stem aktab) → tkatbi, nkatbou.
  if (ref.leadingVowel) while (tokens[i]?.vowel) i++;
  for (let c = 0; c < ref.consonants.length; c++) {
    if (c > 0) while (tokens[i]?.vowel) i++;
    const t = tokens[i];
    if (!t || t.vowel || t.key !== ref.consonants[c]) return null;
    i++;
  }
  for (let v = 0; v < ref.trailingVowels; v++) {
    if (!tokens[i]?.vowel) return null;
    i++;
  }
  return i;
}

function endingOk(after: Token[], stemLast: Token, person: Person, ref: Reference): boolean {
  const { script, tense } = ref;
  const endings = CONJUGATION_TABLES[script][tense][person].endings;
  const got = keysOf(after);
  if (!after.length) {
    if (endings.includes('')) return true;
    // After a stem ending in a vowel, that same vowel stands for the ending: nti t·mshi.
    return stemLast.vowel && endings.some((e) => keyOf(e, script) === stemLast.key);
  }
  for (const e of endings) {
    if (!e) continue;
    const afterVowelOnly = script === 'latin' && (e === 'w' || e === 'y' || (tense === 'accompli' && person === 'hiya' && e === 't'));
    if (afterVowelOnly && !stemLast.vowel) continue;
    if (keyOf(e, script) === got) return true;
    if (
      tense === 'accompli' &&
      !stemLast.vowel &&
      I_VARIANT_PERSONS.includes(person) &&
      keyOf(I_VARIANT[script] + e, script) === got
    )
      return true;
  }
  return false;
}

/** Splits a form, or returns null when unsure (show plain). */
export function conjugationParts(
  form: string,
  person: Person,
  tense: Tense,
  script: Script,
  ref: Reference,
): ConjugationPart[] | null {
  if (ref.script !== script || ref.tense !== tense) return null;
  const tokens = tokenize(form, script);
  if (!tokens?.length) return null;
  let found: ConjugationPart[] | null = null;
  for (let s = 0; s < tokens.length; s++) {
    if (tense === 'accompli' && s > 0) break;
    const e = matchStem(tokens, s, ref);
    if (e === null) continue;
    let split = { preverb: 0, prefix: 0 };
    if (tense === 'inaccompli') {
      const b = splitBefore(tokens.slice(0, s), person, script);
      if (!b) continue;
      split = b;
    }
    if (!endingOk(tokens.slice(e), tokens[e - 1], person, ref)) continue;
    if (found) return null; // several readings: unsure
    const slice = (from: number, to: number) =>
      from === to ? '' : form.slice(tokens[from].start, to < tokens.length ? tokens[to].start : form.length);
    found = (
      [
        { kind: 'preverb', text: slice(0, split.preverb) },
        { kind: 'prefix', text: slice(split.preverb, s) },
        { kind: 'stem', text: slice(s, e) },
        { kind: 'ending', text: slice(e, tokens.length) },
      ] as ConjugationPart[]
    ).filter((p) => p.text);
  }
  return found;
}
