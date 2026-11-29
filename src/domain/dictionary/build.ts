/**
 * Builds the English → Darija dictionary from DODa's word lists (DICTIONARY_PLAN.md §3).
 * Pure: takes parsed CSV rows, returns the file. Run by `npm run lexicon` (scripts/build-lexicon.ts)
 * and by the unit tests on a small fixture. Erasable TypeScript with `.ts` imports (Node runs it).
 */
import { lookupKey, normalizeArabic } from '../translit/key.ts';
import { normalizeEnglish } from './normalize.ts';
import type { DictEntry, DictionaryFile, DictPos } from './types.ts';

export interface CsvFile {
  /** Path inside the DODa tarball, e.g. "semantic categories/animals.csv". */
  path: string;
  rows: Array<Record<string, string>>;
}

export interface DictionaryStats {
  rows: number;
  entries: number;
  verbs: number;
  verbsWithMudari: number;
  /** Māḍī spellings of the verbs left without a muḍāriʿ (listed by `lexicon:eval`). */
  unmatchedVerbs: string[];
}

/** Syntactic word lists, in this order (DODa lists common words first in each). */
const SYNTACTIC: Array<[string, DictPos]> = [
  ['nouns', 'noun'],
  ['verbs', 'verb'],
  ['adjectives', 'adj'],
  ['adverbs', 'adv'],
  ['prepositions', 'prep'],
  ['pronouns', 'pron'],
];
const SEMANTIC_EXCLUDED = new Set(['femalenames', 'malenames']);

const fileStem = (path: string) => path.replace(/^.*\//, '').replace(/\.csv$/, '');

/** Which word-list files are read, in build order, with their part of speech and theme. */
export function dictionarySources(files: CsvFile[]): Array<CsvFile & { pos: DictPos; theme?: string }> {
  const byPath = new Map(files.map((f) => [f.path, f]));
  const out: Array<CsvFile & { pos: DictPos; theme?: string }> = [];
  for (const [stem, pos] of SYNTACTIC) {
    const f = byPath.get(`syntactic categories/${stem}.csv`);
    if (f) out.push({ ...f, pos });
  }
  for (const f of files
    .filter((x) => x.path.startsWith('semantic categories/'))
    .sort((a, b) => a.path.localeCompare(b.path))) {
    const theme = fileStem(f.path);
    if (!SEMANTIC_EXCLUDED.has(theme)) out.push({ ...f, pos: 'noun', theme });
  }
  return out;
}

const variantsOf = (r: Record<string, string>) =>
  Object.keys(r)
    .filter((k) => /^n\d$/.test(k))
    .sort()
    .map((k) => r[k].trim())
    .filter(Boolean);

// ---------------------------------------------------------------------------
// Default spelling (§3.4)

/** Digits other than 3 (ع) and 7 (ح) are DODa conventions the app doesn't use. */
const hasOtherDigit = (s: string) => /[0-24-689]/.test(s);
const hasVowelBetweenConsonants = (s: string) => /[^aeiou\s\d'-][aeiou]+[^aeiou\s'-]/i.test(s);
/** The safe DODa digit mappings: 9 → q, 5 → kh, 8 → h. */
const mapDigits = (s: string) => s.replace(/9/g, 'q').replace(/5/g, 'kh').replace(/8/g, 'h');

/**
 * Spellings in display order: the default first (no digit other than 3/7, then a written vowel,
 * then DODa's order), the others after it in DODa's order. A default still holding 9/5/8 gets
 * them mapped, unless that changes nothing; the DODa form stays among the others.
 */
export function orderSpellings(variants: string[]): string[] {
  const unique = [...new Set(variants)];
  if (unique.length === 0) return [];
  const score = (s: string) => (hasOtherDigit(s) ? 0 : 2) + (hasVowelBetweenConsonants(s) ? 1 : 0);
  let best = unique[0];
  for (const v of unique) if (score(v) > score(best)) best = v;
  const rest = unique.filter((v) => v !== best);
  const mapped = mapDigits(best);
  if (mapped !== best && !unique.includes(mapped)) return [mapped, best, ...rest];
  return [best, ...rest];
}

// ---------------------------------------------------------------------------
// Muḍāriʿ (§3.3)

/** `kayakol` → `yakol`, `kaychrb` → `ychrb`, `taykteb` → `ykteb`. */
export function mudariFromHowa(howa: string): string | undefined {
  const h = howa.trim().split(/\s+/)[0] ?? '';
  const stem = h.replace(/^(ka|ta)(?=[iy])/, '');
  return stem && stem !== h ? mapDigits(stem) : undefined;
}

/** A looser key for the join when the root is spelled differently (`dkhel` / `dkhol`). */
const skeleton = (latin: string) => lookupKey(latin).replace(/[aio]/g, '');

interface MudariIndex {
  /** The root exactly as written (lower case): `3ber` and `3bber` are two verbs. */
  byRoot: Map<string, string>;
  byKey: Map<string, string>;
  /** Skeleton → muḍāriʿ, or null when the skeleton is ambiguous. */
  bySkeleton: Map<string, string | null>;
}

function mudariIndex(rows: Array<Record<string, string>>): MudariIndex {
  const byRoot = new Map<string, string>();
  const byKey = new Map<string, string>();
  const bySkeleton = new Map<string, string | null>();
  const addSkeleton = (k: string, m: string) => {
    if (!k) return;
    const cur = bySkeleton.get(k);
    if (cur === undefined) bySkeleton.set(k, m);
    else if (cur !== m) bySkeleton.set(k, null);
  };
  for (const r of rows) {
    const m = mudariFromHowa(r.howa ?? '');
    if (!m || !r.root) continue;
    const root = r.root.trim().toLowerCase();
    if (!byRoot.has(root)) byRoot.set(root, m);
    const key = lookupKey(r.root);
    if (key && !byKey.has(key)) byKey.set(key, m);
    addSkeleton(skeleton(r.root), m);
    // The conjugated stem without its y-: kayakol → akol, kaydkhol → dkhol.
    const stem = m.replace(/^y/, '');
    const stemKey = lookupKey(stem);
    if (stemKey && !byKey.has(stemKey)) byKey.set(stemKey, m);
  }
  return { byRoot, byKey, bySkeleton };
}

function findMudari(spellings: string[], idx: MudariIndex): string | undefined {
  for (const s of spellings) {
    const m = idx.byRoot.get(s.toLowerCase());
    if (m) return m;
  }
  for (const s of spellings) {
    const m = idx.byKey.get(lookupKey(s));
    if (m) return m;
  }
  for (const s of spellings) {
    const m = idx.bySkeleton.get(skeleton(s));
    if (m) return m;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Build

export function buildDictionary(
  files: CsvFile[],
  sha: string,
): { dictionary: DictionaryFile; stats: DictionaryStats } {
  const present = files.find((f) => f.path === 'syntactic categories/conjug_present.csv');
  const mudaris = mudariIndex(present?.rows ?? []);

  interface Draft {
    en: string;
    key: string;
    variants: string[];
    ar: string;
    pos: DictPos;
    theme?: string;
  }
  const drafts: Draft[] = [];
  const byMergeKey = new Map<string, Draft>();
  let rowCount = 0;

  for (const src of dictionarySources(files)) {
    for (const r of src.rows) {
      const en = (r.eng ?? '').trim().replace(/\s+/g, ' ');
      const key = normalizeEnglish(en);
      const ar = (r.darija_ar ?? '').trim().replace(/\s+/g, ' ');
      const variants = variantsOf(r);
      if (!key || !normalizeArabic(ar) || !variants.length) continue;
      rowCount++;
      // Same Arabic (tashkeel aside) and same gloss: one entry, spellings combined.
      const mergeKey = `${normalizeArabic(ar)}\u0000${key}`;
      const existing = byMergeKey.get(mergeKey);
      if (existing) {
        existing.variants.push(...variants);
        // A syntactic list knows the part of speech better than a theme list.
        existing.theme ??= src.theme;
        continue;
      }
      const d: Draft = { en, key, variants: [...variants], ar, pos: src.pos, theme: src.theme };
      drafts.push(d);
      byMergeKey.set(mergeKey, d);
    }
  }

  const unmatchedVerbs: string[] = [];
  const entries: DictEntry[] = drafts.map((d) => {
    const latin = orderSpellings(d.variants);
    const e: DictEntry = { en: d.en, latin, ar: d.ar, pos: d.pos };
    if (d.theme) e.theme = d.theme;
    if (d.pos === 'verb') {
      const m = findMudari(latin, mudaris);
      if (m) e.mudari = m;
      else unmatchedVerbs.push(latin[0]);
    }
    return e;
  });

  const index: Record<string, number[]> = {};
  drafts.forEach((d, i) => {
    (index[d.key] ??= []).push(i);
  });
  const sortedIndex: Record<string, number[]> = {};
  for (const k of Object.keys(index).sort()) sortedIndex[k] = index[k];

  const verbs = entries.filter((e) => e.pos === 'verb').length;
  return {
    dictionary: { v: 1, doda: sha, entries, index: sortedIndex },
    stats: {
      rows: rowCount,
      entries: entries.length,
      verbs,
      verbsWithMudari: verbs - unmatchedVerbs.length,
      unmatchedVerbs,
    },
  };
}

/** One entry per line: a reviewable diff when the pinned SHA changes. */
export function serializeDictionary(d: DictionaryFile): string {
  const entries = d.entries.map((e) => JSON.stringify(e)).join(',\n');
  const index = Object.entries(d.index)
    .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`)
    .join(',\n');
  return `{"v":${d.v},"doda":${JSON.stringify(d.doda)},"entries":[\n${entries}\n],"index":{\n${index}\n}}\n`;
}
