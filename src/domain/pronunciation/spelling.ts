/**
 * Geminates and consonant clusters from the teacher's Latin spelling (PRONUNCIATION_PLAN.md §4.4).
 * The text is only parsed, never rewritten. The teacher's clip decides the syllable count; the
 * spelling only helps place and name a problem.
 *
 * Interval indices match `findIntervals`: 0 = onset (before the first vowel), k = the consonants
 * between vowel group k − 1 and vowel group k, last = coda.
 */

export interface SpellingUnit {
  text: string;
  vowel: boolean;
  /** Word index (spaces are word boundaries). */
  word: number;
  /** An unwritten short vowel (see below), not in the spelling. */
  implicit?: boolean;
}

export interface Geminate {
  /** As spelled: `mm`, `ll`, `shsh`. */
  text: string;
  interval: number;
  kind: 'stop' | 'continuant';
  /** First sound of the take: a stop closure there can't be told from the silence before it. */
  atStart: boolean;
  /** Not checked (initial stop geminate). */
  checkable: boolean;
}

export interface Cluster {
  text: string;
  interval: number;
}

export interface SpellingHints {
  units: SpellingUnit[];
  /** Vowel groups, implicit ones included: a hint for the syllable count. */
  vowelGroups: number;
  geminates: Geminate[];
  clusters: Cluster[];
}

const DIGRAPHS = ['kh', 'gh', 'sh', 'ch', 'ou'];
const VOWELS = new Set([
  'a',
  'e',
  'i',
  'o',
  'u',
  'ou',
  'à',
  'â',
  'ä',
  'é',
  'è',
  'ê',
  'ë',
  'î',
  'ï',
  'ô',
  'ö',
  'û',
  'ù',
  'ü',
]);
const STOPS = new Set(['b', 't', 'd', 'k', 'g', 'q', '9']);

/** Lower case, hyphens and apostrophes dropped (`l-lil` → `llil`), punctuation removed. */
export function normaliseForParsing(latin: string): string {
  return latin
    .toLowerCase()
    .replace(/[-'’ʼ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenise(latin: string): SpellingUnit[] {
  const out: SpellingUnit[] = [];
  normaliseForParsing(latin)
    .split(' ')
    .filter(Boolean)
    .forEach((word, w) => {
      for (let i = 0; i < word.length;) {
        const two = word.slice(i, i + 2);
        const text = DIGRAPHS.includes(two) ? two : word[i];
        out.push({ text, vowel: VOWELS.has(text), word: w });
        i += text.length;
      }
    });
  return out;
}

/**
 * A geminate right after a consonant of the same word carries an unwritten short vowel before it
 * (`3llem` = 3ə-llem, `bzzaf` = bə-zzaf, `l-7mmam` = l7ə-mmam): Darija never says C + CC there.
 */
function withImplicitVowels(units: SpellingUnit[]): SpellingUnit[] {
  const out: SpellingUnit[] = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const prev = units[i - 1];
    const next = units[i + 1];
    const startsGeminate = !u.vowel && next && !next.vowel && next.text === u.text && next.word === u.word;
    if (startsGeminate && prev && !prev.vowel && prev.word === u.word && prev.text !== u.text)
      out.push({ text: 'ə', vowel: true, word: u.word, implicit: true });
    out.push(u);
  }
  return out;
}

export function spellingHints(latin: string): SpellingHints {
  const units = withImplicitVowels(tokenise(latin));
  const geminates: Geminate[] = [];
  const clusters: Cluster[] = [];
  let groups = 0;

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.vowel) {
      if (i === 0 || !units[i - 1].vowel || units[i - 1].word !== u.word) groups++;
      continue;
    }
    const next = units[i + 1];
    // Geminate: two identical consonants in a row, also across a space.
    if (next && !next.vowel && next.text === u.text && (i === 0 || units[i - 1].text !== u.text)) {
      const kind = STOPS.has(u.text) ? 'stop' : 'continuant';
      const atStart = i === 0;
      geminates.push({
        text: u.text + u.text,
        interval: groups,
        kind,
        atStart,
        checkable: !(atStart && kind === 'stop'),
      });
    }
    // Cluster: a run of 2+ consonants within a word, not just one geminate.
    const startsRun = i === 0 || units[i - 1].vowel || units[i - 1].word !== u.word;
    if (startsRun) {
      let j = i;
      while (j < units.length && !units[j].vowel && units[j].word === u.word) j++;
      const run = units.slice(i, j);
      const onlyGeminate = run.length === 2 && run[0].text === run[1].text;
      if (run.length >= 2 && !onlyGeminate)
        clusters.push({ text: run.map((r) => r.text).join(''), interval: groups });
    }
  }
  return { units, vowelGroups: groups, geminates, clusters };
}
