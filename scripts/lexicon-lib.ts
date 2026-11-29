/**
 * Shared by build-lexicon.ts and eval-lexicon.ts: fetch the Darija Open Dataset at a pinned
 * commit (cached in .cache/doda/), read its CSV files and build the Latin → Arabic lexicon.
 * See ARABIC_TRANSLITERATION_PLAN.md §1 and §3.
 *
 * Runs with Node 24's built-in TypeScript support (type stripping): no enums, no imports
 * without the `.ts` extension.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { lookupKey, normalizeArabic, hasArabicLetter } from '../src/domain/translit/key.ts';
import { tokenize } from '../src/domain/translit/morphology.ts';
import type { CsvFile } from '../src/domain/dictionary/build.ts';

/** Pinned DODa commit (github.com/darija-open-dataset/dataset, main on 2026-11-29). Never read `main`. */
export const DODA_SHA = 'feb88ff23153283c47d83dd677b432fe0cbac15a';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CACHE_DIR = join(ROOT, '.cache', 'doda');
export const LEXICON_PATH = join(ROOT, 'src', 'data', 'lexicon', 'darija-lexicon.json');

/** Weights (plan §3). */
const WEIGHT_WORD_LIST = 5;
const WEIGHT_SENTENCE = 1;
const WEIGHT_INFORMAL = 0.5;
const KEEP_MIN_WEIGHT = 2;
const MAX_PER_KEY = 3;
/** 1 row in 20 of the word list is held out of the build, for an honest eval. */
const HOLD_OUT_MODULO = 20;

// ---------------------------------------------------------------------------
// Download + tar

export async function loadTarball(sha = DODA_SHA): Promise<Buffer> {
  const file = join(CACHE_DIR, `${sha}.tar.gz`);
  if (!existsSync(file)) {
    const url = `https://codeload.github.com/darija-open-dataset/dataset/tar.gz/${sha}`;
    console.log(`Téléchargement de DODa @ ${sha.slice(0, 7)}…`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`DODa download failed: ${res.status} ${res.statusText}`);
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(file);
}

/** Minimal ustar / pax reader: path (without the top folder) → file contents. */
export function readTar(gz: Buffer): Map<string, Buffer> {
  const tar = gunzipSync(gz);
  const files = new Map<string, Buffer>();
  const str = (b: Buffer) => b.toString('utf8').replace(/\0.*$/s, '');
  let offset = 0;
  let paxPath: string | undefined;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const name = str(header.subarray(0, 100));
    const size = parseInt(str(header.subarray(124, 136)).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const prefix = str(header.subarray(345, 500));
    const body = tar.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') {
      const m = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8'));
      paxPath = m?.[1];
      continue;
    }
    if (type === 'g') continue;
    const full = paxPath ?? (prefix ? `${prefix}/${name}` : name);
    paxPath = undefined;
    if (type === '0' || type === '\0') files.set(full.replace(/^[^/]+\//, ''), Buffer.from(body));
  }
  return files;
}

// ---------------------------------------------------------------------------
// CSV

/** RFC 4180-ish CSV: quoted fields, "" escapes, newlines inside quotes. First row = header. */
export function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) return [];
  const names = header.map((h) => h.trim());
  return body
    .filter((r) => r.some((x) => x.trim()))
    .map((r) => Object.fromEntries(names.map((n, i) => [n, (r[i] ?? '').trim()])));
}

// ---------------------------------------------------------------------------
// Sources

export interface WordRow {
  file: string;
  variants: string[];
  arabic: string;
}

export interface SentenceRow {
  latin: string;
  arabic: string;
  weight: number;
}

export interface DodaData {
  wordRows: WordRow[];
  sentenceRows: SentenceRow[];
}

const NOT_USED = /(conjug_|imperatives|masculine_feminine_plural|verb-to-noun|\(in\)definite|names\.csv$)/;

function isWordListFile(path: string): boolean {
  return (
    /^(syntactic categories|semantic categories)\//.test(path) || /^x-tra\/(utils|weird)\.csv$/.test(path)
  );
}

function sentenceWeight(path: string): number | null {
  if (path === 'sentences/sentences.csv' || path === 'x-tra/shorts.csv') return WEIGHT_SENTENCE;
  if (/^ongoing\/.*\.csv$/.test(path) || /^x-tra\/(idioms|proverbs)\.csv$/.test(path)) return WEIGHT_INFORMAL;
  if (path === 'imagenet_b_darija.csv') return WEIGHT_INFORMAL;
  return null;
}

export function readDoda(files: Map<string, Buffer>): DodaData {
  const wordRows: WordRow[] = [];
  const sentenceRows: SentenceRow[] = [];
  const paths = [...files.keys()].filter((p) => p.endsWith('.csv') && !NOT_USED.test(p)).sort();
  for (const path of paths) {
    const rows = parseCsv(files.get(path)!.toString('utf8'));
    if (!rows.length || !('darija_ar' in rows[0])) continue;
    if (isWordListFile(path)) {
      for (const r of rows) {
        const variants = Object.keys(r)
          .filter((k) => /^n\d$/.test(k))
          .map((k) => r[k])
          .filter(Boolean);
        if (variants.length && r.darija_ar) wordRows.push({ file: path, variants, arabic: r.darija_ar });
      }
      continue;
    }
    const weight = sentenceWeight(path);
    if (weight === null) continue;
    const latinCols = Object.keys(rows[0]).filter((k) => k === 'darija' || /_darija$/.test(k));
    for (const r of rows)
      for (const col of latinCols)
        if (r[col] && r.darija_ar) sentenceRows.push({ latin: r[col], arabic: r.darija_ar, weight });
  }
  return { wordRows, sentenceRows };
}

/** FNV-1a, for a split that doesn't depend on row order. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function isHeldOut(row: WordRow): boolean {
  return hash(`${row.variants[0]}|${row.arabic}`) % HOLD_OUT_MODULO === 0;
}

// ---------------------------------------------------------------------------
// Build

const latinWords = (s: string) =>
  tokenize(s)
    .filter((t) => t.kind === 'word')
    .map((t) => lookupKey(t.text))
    .filter(Boolean);
const arabicWords = (s: string) => normalizeArabic(s).split(' ').filter(hasArabicLetter);

/** Numbers and prices (`10dh`, `15h`) are not words: keys starting with two digits are dropped. */
const usableKey = (key: string) => !!key && !/^\d{2}/.test(key);
/** Arabic with Latin digits or symbols is noise from the sentence files. */
const usableArabic = (ar: string) => !!ar && hasArabicLetter(ar) && !/[0-9%$€@#]/.test(ar);

export interface BuiltLexicon {
  v: 1;
  doda: string;
  words: Record<string, string[]>;
}

export interface BuildStats {
  wordRows: number;
  heldOut: number;
  sentenceRows: number;
  alignedRows: number;
  keys: number;
}

export function buildLexicon(data: DodaData, sha = DODA_SHA): { lexicon: BuiltLexicon; stats: BuildStats } {
  const weights = new Map<string, Map<string, number>>();
  const add = (key: string, arabic: string, w: number) => {
    if (!usableKey(key) || !usableArabic(arabic)) return;
    const m = weights.get(key) ?? new Map<string, number>();
    m.set(arabic, (m.get(arabic) ?? 0) + w);
    weights.set(key, m);
  };

  let heldOut = 0;
  for (const row of data.wordRows) {
    if (isHeldOut(row)) {
      heldOut++;
      continue;
    }
    const ar = arabicWords(row.arabic).join(' ');
    for (const key of new Set(row.variants.map(lookupKey))) add(key, ar, WEIGHT_WORD_LIST);
  }

  let aligned = 0;
  for (const row of data.sentenceRows) {
    const lat = latinWords(row.latin);
    const ar = arabicWords(row.arabic);
    if (!lat.length || lat.length !== ar.length) continue;
    aligned++;
    lat.forEach((key, i) => add(key, ar[i], row.weight));
  }

  const words: Record<string, string[]> = {};
  for (const key of [...weights.keys()].sort()) {
    const sorted = [...weights.get(key)!.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    let kept = sorted.filter(([, w]) => w >= KEEP_MIN_WEIGHT);
    if (!kept.length) kept = sorted.slice(0, 1);
    words[key] = kept.slice(0, MAX_PER_KEY).map(([ar]) => ar);
  }
  return {
    lexicon: { v: 1, doda: sha, words },
    stats: {
      wordRows: data.wordRows.length,
      heldOut,
      sentenceRows: data.sentenceRows.length,
      alignedRows: aligned,
      keys: Object.keys(words).length,
    },
  };
}

/** One key per line: a reviewable diff when the pinned SHA changes. */
export function serializeLexicon(lex: BuiltLexicon): string {
  const lines = Object.entries(lex.words).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
  return `{"v":${lex.v},"doda":${JSON.stringify(lex.doda)},"words":{\n${lines.join(',\n')}\n}}\n`;
}

// ---------------------------------------------------------------------------
// English → Darija dictionary (DICTIONARY_PLAN.md §3)

export const DICTIONARY_PATH = join(ROOT, 'src', 'data', 'lexicon', 'darija-dictionary.json');

/** The CSV files the dictionary is built from, parsed (the build itself is in src/domain/dictionary). */
export function readDodaDictionary(files: Map<string, Buffer>): CsvFile[] {
  return [...files.keys()]
    .filter(
      (p) =>
        p.endsWith('.csv') &&
        (p.startsWith('semantic categories/') ||
          /^syntactic categories\/(nouns|verbs|adjectives|adverbs|prepositions|pronouns|conjug_present)\.csv$/.test(
            p,
          )),
    )
    .sort()
    .map((path) => ({ path, rows: parseCsv(files.get(path)!.toString('utf8')) }));
}
