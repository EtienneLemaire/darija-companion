/**
 * npm run lexicon:eval [backup.json] — first-candidate and top-3 accuracy of suggestArabic()
 * (ARABIC_TRANSLITERATION_PLAN.md §7) on:
 *   1. the dev seed pairs (src/data/devSeed.ts): words, plus sentence words aligned 1:1;
 *   2. the 5 % of the DODa word list held out of the build;
 *   3. optionally, a backup file exported from the app (stays local; only confirmed Arabic).
 * Uses DODa + letter rules only (no notebook), so the seed numbers aren't flattered.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lookupKey, normalizeArabic } from '../src/domain/translit/key.ts';
import { groupWords, tokenize } from '../src/domain/translit/morphology.ts';
import { suggestArabic } from '../src/domain/translit/suggest.ts';
import type { Candidate, Lexicon } from '../src/domain/translit/types.ts';
import { buildDictionary } from '../src/domain/dictionary/build.ts';
import { searchDictionary } from '../src/domain/dictionary/search.ts';
import type { DictionaryFile } from '../src/domain/dictionary/types.ts';
import {
  DICTIONARY_PATH,
  DODA_SHA,
  isHeldOut,
  LEXICON_PATH,
  loadTarball,
  readDoda,
  readDodaDictionary,
  readTar,
  ROOT,
} from './lexicon-lib.ts';

const lexicon = JSON.parse(readFileSync(LEXICON_PATH, 'utf8')) as Lexicon;
const sources = { lexicon };

interface Case {
  latin: string;
  arabic: string;
}

/** Arabic compared without tashkeel / punctuation, alef forms unified only if asked. */
const norm = (s: string) => normalizeArabic(s);

function candidatesFor(latin: string): Candidate[] {
  const s = suggestArabic(latin, sources);
  if (!s) return [];
  const words = s.words.filter((w) => w.kind === 'word');
  if (words.length === 1) return words[0].candidates;
  // Several positions (shouldn't happen for single words): whole text only.
  return [
    {
      arabic: s.text,
      source: words.every((w) => w.candidates[0].source === 'rules') ? 'rules' : 'doda',
      score: 0,
    },
  ];
}

function cause(c: Case, cands: Candidate[]): string {
  if (!cands.length) return 'aucune suggestion';
  if (cands.every((x) => x.source === 'rules')) return 'inconnu (règles)';
  if (cands.some((x) => norm(x.arabic) === norm(c.arabic))) return 'autre orthographe en premier';
  return 'pas dans les candidats';
}

function evaluate(title: string, cases: Case[], showFailures: number) {
  let first = 0;
  let top3 = 0;
  let found = 0;
  const failures: string[] = [];
  for (const c of cases) {
    const cands = candidatesFor(c.latin);
    const ranks = cands.map((x) => norm(x.arabic));
    const idx = ranks.indexOf(norm(c.arabic));
    if (cands.some((x) => x.source !== 'rules')) found++;
    if (idx === 0) first++;
    if (idx >= 0 && idx < 3) top3++;
    if (idx !== 0)
      failures.push(
        `  ${c.latin.padEnd(18)} attendu ${c.arabic.padEnd(12)} obtenu ${cands.map((x) => `${x.arabic}${x.source === 'rules' ? '*' : ''}`).join(' / ') || '—'}  → ${cause(c, cands)}`,
      );
  }
  const n = cases.length;
  const pct = (x: number) => (n ? `${Math.round((x / n) * 100)} %` : '—');
  console.log(`\n${title} (${n})`);
  console.log(
    `  trouvé ${found}/${n} · 1re suggestion correcte ${first}/${n} (${pct(first)}) · top 3 ${top3}/${n} (${pct(top3)})`,
  );
  if (failures.length && showFailures) {
    console.log(
      `  échecs${failures.length > showFailures ? ` (${showFailures} premiers sur ${failures.length})` : ''} :`,
    );
    console.log(failures.slice(0, showFailures).join('\n'));
  }
  return { first, top3, n };
}

/** (Latin, Arabic) pairs → word cases: single items as-is, sentences split when word counts match. */
function toWordCases(pairs: Case[]): Case[] {
  const byKey = new Map<string, Case>();
  for (const p of pairs) {
    const groups = groupWords(tokenize(p.latin));
    const ar = normalizeArabic(p.arabic).split(' ').filter(Boolean);
    if (groups.length === 1)
      byKey.set(lookupKey(groups[0].latin), { latin: groups[0].latin, arabic: ar.join(' ') });
    else if (groups.length === ar.length)
      groups.forEach((g, i) => {
        const k = lookupKey(g.latin);
        if (!byKey.has(k)) byKey.set(k, { latin: g.latin, arabic: ar[i] });
      });
  }
  return [...byKey.values()];
}

// 1. Dev seed ---------------------------------------------------------------
const seedSrc = readFileSync(join(ROOT, 'src', 'data', 'devSeed.ts'), 'utf8');
const str = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;
const seedPairs: Case[] = [];
for (const m of seedSrc.matchAll(new RegExp(`darijaLatin: ${str},\\s*darijaArabic: ${str}`, 'g')))
  seedPairs.push({ latin: m[1] ?? m[2], arabic: m[3] ?? m[4] });
for (const m of seedSrc.matchAll(new RegExp(`\\['\\w+', ${str}, ${str}\\]`, 'g')))
  seedPairs.push({ latin: m[1] ?? m[2], arabic: m[3] ?? m[4] });

const seedWords = toWordCases(seedPairs);
const seed = evaluate('Échantillon de dev — mots', seedWords, 50);

const seedSentences = seedPairs.filter((p) => groupWords(tokenize(p.latin)).length > 1);
let sentOk = 0;
for (const p of seedSentences)
  if (norm(suggestArabic(p.latin, sources)?.text ?? '') === norm(p.arabic)) sentOk++;
console.log(`  phrases entières correctes : ${sentOk}/${seedSentences.length}`);
for (const p of seedSentences) {
  const got = suggestArabic(p.latin, sources)?.text ?? '';
  console.log(
    `  ${norm(got) === norm(p.arabic) ? '✓' : '✗'} ${p.latin} → ${got}${norm(got) === norm(p.arabic) ? '' : `   (attendu ${p.arabic})`}`,
  );
}

// 2. Held-out DODa word list -----------------------------------------------
const data = readDoda(readTar(await loadTarball(DODA_SHA)));
const heldOut: Case[] = data.wordRows
  .filter(isHeldOut)
  .flatMap((r) => r.variants.map((v) => ({ latin: v, arabic: normalizeArabic(r.arabic) })));
evaluate('DODa, liste de mots mise de côté (5 %)', heldOut, 15);

// 3. Optional backup --------------------------------------------------------
const backupPath = process.argv[2];
if (backupPath) {
  const backup = JSON.parse(readFileSync(backupPath, 'utf8')) as {
    data?: { items?: Array<{ darijaLatin: string; darijaArabic?: string; arabicOrigin?: string }> };
  };
  const items = (backup.data?.items ?? []).filter((i) => i.darijaArabic && !i.arabicOrigin);
  evaluate(
    'Ta sauvegarde — mots',
    toWordCases(items.map((i) => ({ latin: i.darijaLatin, arabic: i.darijaArabic! }))),
    30,
  );
}

const target = seed.first >= Math.ceil(seed.n * (22 / 26)) && seed.top3 >= Math.ceil(seed.n * (25 / 26));
console.log(`\nObjectif seed (≥ 22/26 en 1re, ≥ 25/26 en top 3) : ${target ? 'atteint' : 'pas encore'}`);

// 4. English → Darija dictionary (DICTIONARY_PLAN.md §7) --------------------
// Read through by hand after each DODA_SHA bump.
{
  const dict = JSON.parse(readFileSync(DICTIONARY_PATH, 'utf8')) as DictionaryFile;
  const { stats } = buildDictionary(readDodaDictionary(readTar(await loadTarball(DODA_SHA))), DODA_SHA);
  console.log(`\nDictionnaire anglais → darija`);
  console.log(
    `  ${dict.entries.length} entrées, ${Object.keys(dict.index).length} clés anglaises · verbes : ${stats.verbsWithMudari}/${stats.verbs} avec moudariʿ`,
  );
  if (stats.unmatchedVerbs.length)
    console.log(`  verbes sans moudariʿ (${stats.unmatchedVerbs.length}) : ${stats.unmatchedVerbs.join(', ')}`);
  const SPOT = [
    'water', 'bread', 'house', 'go', 'eat', 'want', 'beautiful', 'money', 'tea', 'taxi',
    'dog', 'cat', 'car', 'work', 'sleep', 'drink', 'big', 'small', 'today', 'tomorrow',
    'friend', 'mother', 'school', 'market', 'buy', 'speak', 'understand', 'good', 'expensive', 'thank you',
  ];
  console.log(`  liste de contrôle (${SPOT.length} mots) :`);
  for (const w of SPOT) {
    const hits = searchDictionary(dict, w, { limit: 4 });
    const shown = hits
      .map((h) => `${h.entry.latin[0]}${h.entry.mudari ? ` / ${h.entry.mudari}` : ''} ${h.entry.ar} (${h.entry.pos}${h.level === 'exact' ? '' : `, ${h.level}`})`)
      .join(' ; ');
    console.log(`  ${w.padEnd(12)} ${shown || '— rien'}`);
  }
}
