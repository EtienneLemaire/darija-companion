/**
 * Letter-by-letter fallback (ARABIC_TRANSLITERATION_PLAN.md §4.4): greedy longest match, left
 * to right. Only used when neither the notebook nor DODa knows a word, and shown as "estimation".
 */

const DIGRAPHS: Record<string, string> = {
  sh: 'ش',
  ch: 'ش',
  kh: 'خ',
  gh: 'غ',
  dj: 'ج',
  ou: 'و',
};

const SINGLE: Record<string, string> = {
  '3': 'ع',
  '7': 'ح',
  '9': 'ق',
  '2': 'ء',
  '5': 'خ',
  '8': 'ه',
  q: 'ق',
  x: 'ش',
  j: 'ج',
  b: 'ب',
  p: 'ب',
  t: 'ت',
  d: 'د',
  r: 'ر',
  z: 'ز',
  s: 'س',
  c: 'ك',
  f: 'ف',
  v: 'ف',
  k: 'ك',
  l: 'ل',
  m: 'م',
  n: 'ن',
  h: 'ه',
  w: 'و',
  y: 'ي',
  g: 'ڭ',
  u: 'و',
  o: 'و',
  i: 'ي',
  a: 'ا',
  e: '',
};

/** DODa-style capitals for emphatics, when not the first letter of the word (`DaSr`, `khDra`). */
const EMPHATIC: Record<string, string> = { S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', H: 'ح' };

/** Transliterate one Latin word (no spaces, no punctuation) letter by letter. */
export function rulesTransliterate(word: string): string {
  const units: Array<{ latin: string; ar: string }> = [];
  let i = 0;
  while (i < word.length) {
    const ch = word[i];
    if (i > 0 && EMPHATIC[ch] && !(ch === 'S' && word[i + 1]?.toLowerCase() === 'h')) {
      units.push({ latin: ch, ar: EMPHATIC[ch] });
      i++;
      continue;
    }
    const two = word.slice(i, i + 2).toLowerCase();
    if (DIGRAPHS[two] !== undefined) {
      units.push({ latin: two, ar: DIGRAPHS[two] });
      i += 2;
      continue;
    }
    const one = ch.toLowerCase();
    if (SINGLE[one] !== undefined) units.push({ latin: one, ar: SINGLE[one] });
    i++;
  }

  let out = '';
  units.forEach((u, idx) => {
    const prev = units[idx - 1];
    // Doubled consonant (or vowel): one letter.
    if (prev && prev.latin === u.latin) return;
    if (out === '' && u.latin === '2') out += 'أ';
    else if (out === '' && u.latin === 'i') out += 'إ';
    else out += u.ar;
  });
  return out;
}
